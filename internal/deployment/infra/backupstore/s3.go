package backupstore

import (
	"bytes"
	"context"
	"crypto/tls"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"slices"
	"strings"
	"time"

	"github.com/checkship-deploy/checkship/internal/deployment/domain"
	"github.com/checkship-deploy/checkship/pkg/apperr"
	"github.com/checkship-deploy/checkship/pkg/id"
	"github.com/minio/minio-go/v7"
	"github.com/minio/minio-go/v7/pkg/credentials"
)

// Archives are uploaded in parts of this size, so memory stays flat whatever the archive size.
const partSize = 64 << 20

const (
	transferRetries = 10
	checkRetries    = 3 // Someone waits for the answer, and a wrong certificate stays wrong
)

// A bucket in an S3-compatible storage, through minio-go. minio-go sends no
// checksum headers a server did not ask for, unlike aws-sdk-go-v2 since v1.73,
// which several self-hosted servers reject.
type s3Remote struct {
	client *minio.Client
	bucket string
	prefix string
}

func newS3(access domain.BackupStorageAccess, retries int) (*s3Remote, error) {
	lookup := minio.BucketLookupDNS

	if access.PathStyle {
		lookup = minio.BucketLookupPath
	}

	client, err := minio.New(access.Endpoint, &minio.Options{
		Creds:        credentials.NewStaticV4(access.AccessKey, string(access.SecretKey), ""),
		Secure:       access.UseSSL,
		Region:       access.Region,
		BucketLookup: lookup,
		MaxRetries:   retries,
		Transport: &http.Transport{
			Proxy:                 http.ProxyFromEnvironment,
			ResponseHeaderTimeout: 2 * time.Minute,
			IdleConnTimeout:       90 * time.Second,
		},
	})

	if err != nil {
		return nil, err
	}

	prefix := strings.Trim(access.Prefix, "/")

	if prefix != "" {
		prefix += "/"
	}

	return &s3Remote{client: client, bucket: access.Bucket, prefix: prefix}, nil
}

func (r *s3Remote) Put(ctx context.Context, key string, content io.Reader, size int64) error {
	_, err := r.client.PutObject(ctx, r.bucket, r.prefix+key, content, size, minio.PutObjectOptions{
		ContentType: "application/gzip",
		PartSize:    partSize,
	})

	if err != nil {
		return classify(err, domain.ErrStorageReadWrite)
	}

	// The other copy may be removed next: ask the storage what it really has.
	info, err := r.client.StatObject(ctx, r.bucket, r.prefix+key, minio.StatObjectOptions{})

	if err != nil {
		return classify(err, domain.ErrStorageReadWrite)
	}

	if info.Size != size {
		return apperr.Wrap(domain.ErrStorageIncomplete, fmt.Errorf("%s has %d bytes there instead of %d", key, info.Size, size))
	}

	return nil
}

func (r *s3Remote) Get(ctx context.Context, key string) (io.ReadCloser, int64, error) {
	obj, err := r.client.GetObject(ctx, r.bucket, r.prefix+key, minio.GetObjectOptions{})

	if err != nil {
		return nil, 0, err
	}

	info, err := obj.Stat()

	if err != nil {
		obj.Close()
		return nil, 0, classify(err, domain.ErrStorageReadWrite)
	}

	return obj, info.Size, nil
}

func (r *s3Remote) Remove(ctx context.Context, key string) error {
	if err := r.client.RemoveObject(ctx, r.bucket, r.prefix+key, minio.RemoveObjectOptions{}); err != nil {
		return classify(err, domain.ErrStorageReadWrite)
	}

	return nil
}

type settingsRemotes struct{ reader domain.BackupStorageReader }

// Finds the storages in the database, read on every call so a change on the Storage page applies to
// the next backup.
func NewRemotes(reader domain.BackupStorageReader) Remotes { return settingsRemotes{reader} }

func (r settingsRemotes) Current(ctx context.Context) (Current, error) {
	settings, err := r.reader.Get(ctx)

	if err != nil {
		return Current{}, err
	}

	access, err := settings.Remote()

	if err != nil {
		return Current{}, err
	}

	a, isSet := access.TryGet()

	if !isSet {
		return Current{}, nil
	}

	remote, err := newS3(a, transferRetries)

	if err != nil {
		return Current{}, err
	}

	return Current{ID: settings.ID(), Remote: remote, KeepLocal: settings.KeepLocal()}, nil
}

func (r settingsRemotes) Get(ctx context.Context, id domain.StorageID) (Remote, error) {
	access, err := r.reader.GetAccess(ctx, id)

	if errors.Is(err, apperr.ErrNotFound) {
		return nil, domain.ErrStorageUnreachable
	}

	if err != nil {
		return nil, err
	}

	return newS3(access, transferRetries)
}

type checker struct{}

// Checks storages by creating the bucket if needed, then writing, reading and
// deleting a small object.
func NewChecker() domain.BackupStorageChecker { return checker{} }

func (checker) Check(ctx context.Context, access domain.BackupStorageAccess) error {
	ctx, cancel := context.WithTimeout(ctx, 30*time.Second)
	defer cancel()

	remote, err := newS3(access, checkRetries)

	if err != nil {
		return storageError(err)
	}

	if err = remote.openBucket(ctx, access.Region); err != nil {
		return classify(err, domain.ErrStorageBucket)
	}

	if err = remote.roundTrip(ctx); err != nil {
		return classify(err, domain.ErrStorageReadWrite)
	}

	return nil
}

func (r *s3Remote) openBucket(ctx context.Context, region string) error {
	exists, err := r.client.BucketExists(ctx, r.bucket)

	if err != nil {
		// The answer to a HEAD request has no body, so it can't tell a wrong key from a missing right.
		// This one can.
		if minio.ToErrorResponse(err).Code == accessDenied {
			listCtx, cancel := context.WithCancel(ctx)
			defer cancel()

			for object := range r.client.ListObjects(listCtx, r.bucket, minio.ListObjectsOptions{Prefix: r.prefix, MaxKeys: 1}) {
				if slices.Contains(credentialsRefused, minio.ToErrorResponse(object.Err).Code) {
					return object.Err
				}

				break
			}
		}

		return err
	}

	if exists {
		return nil
	}

	return r.client.MakeBucket(ctx, r.bucket, minio.MakeBucketOptions{Region: region})
}

func (r *s3Remote) roundTrip(ctx context.Context) error {
	key := ".checkship-check-" + id.New[string]()
	payload := []byte("checkship storage check")

	if err := r.Put(ctx, key, bytes.NewReader(payload), int64(len(payload))); err != nil {
		return err
	}

	rc, _, err := r.Get(ctx, key)

	if err != nil {
		return err
	}

	got, err := io.ReadAll(rc)
	rc.Close()

	if err != nil {
		return err
	}

	if !bytes.Equal(got, payload) {
		return errors.New("the object read back differs from the one written")
	}

	return r.Remove(ctx, key)
}

const accessDenied = "AccessDenied"

var credentialsRefused = []string{"InvalidAccessKeyId", "SignatureDoesNotMatch", "InvalidToken", "ExpiredToken", "Unauthorized"}

// The step that failed, as a code. S3 errors hold the address, the bucket and request IDs: that part
// is kept as plain text, which the API leaves out.
func classify(err error, step error) error {
	var (
		certificate *tls.CertificateVerificationError
		network     net.Error
		lookup      *net.OpError
	)

	switch code := minio.ToErrorResponse(err).Code; {
	case errors.As(err, &certificate):
		step = domain.ErrStorageCertificate
	case errors.As(err, &lookup), errors.As(err, &network), errors.Is(err, context.DeadlineExceeded), errors.Is(err, io.EOF):
		step = domain.ErrStorageUnreachable
	case slices.Contains(credentialsRefused, code):
		step = domain.ErrStorageCredentials
	case errors.Is(err, domain.ErrStorageIncomplete):
		return err
	}

	return apperr.Wrap(step, errors.New(err.Error()))
}
