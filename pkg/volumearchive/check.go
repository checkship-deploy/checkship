package volumearchive

import (
	"archive/tar"
	"errors"
	"hash/maphash"
	"io"
	"strings"

	"github.com/checkship-deploy/checkship/pkg/apperr"
)

var (
	ErrDamaged     = apperr.New("archive_damaged")
	ErrTooLarge    = apperr.New("archive_unpacked_too_large")
	ErrUnsafeEntry = apperr.New("unsafe_archive_entry") // A device, or a path that goes through a link
)

const (
	entryKindDir entryKind = iota + 1
	entryKindFile
	entryKindSymlink

	unpackedFactor = 20
	maxEntries     = 5_000_000
	headerSize     = 512
	maxPadding     = 1 << 20 // After the end of the tar
)

type (
	entryKind uint8

	Limits struct {
		Unpacked int64 // Bytes once unpacked
		Entries  int
	}
)

// What an uploaded archive may hold: data rarely compresses more than that, and a small file that
// unpacks without end would fill the disk of a target.
func UploadLimits(maxSize int64) Limits {
	return Limits{Unpacked: maxSize * unpackedFactor, Entries: maxEntries}
}

// Reads an archive made elsewhere to its end and refuses one that checkship would not have written: the
// extraction must stay inside each volume whatever the order of its entries.
//
// Owners and modes are not judged. A file that runs with the rights of its owner is a normal thing to
// find in a volume, so only restore an archive from someone you trust.
func Check(r io.Reader, limits Limits) (Manifest, []VolumeStats, error) {
	archive, err := Open(r)

	if err != nil {
		return Manifest{}, nil, err
	}

	defer archive.Close()

	var (
		manifest = archive.Manifest()
		stats    []VolumeStats
		seen     = make(map[string]bool, len(manifest.Volumes))
		entries  = newEntrySet()
		count    int
		left     = limits.Unpacked
	)

	for {
		hdr, err := archive.tr.Next()

		if errors.Is(err, io.EOF) {
			break
		}

		if err != nil {
			return manifest, nil, damaged(err)
		}

		key, rel, err := splitEntry(hdr.Name)

		if err != nil {
			return manifest, nil, err
		}

		if !manifest.HasVolume(key) {
			return manifest, nil, ErrUnknownVolume
		}

		if len(stats) == 0 || stats[len(stats)-1].Key != key {
			if seen[key] {
				return manifest, nil, ErrVolumeWritten // Its content must be in one piece
			}

			seen[key] = true
			stats = append(stats, VolumeStats{Key: key})
			entries.clear()
		}

		current := &stats[len(stats)-1]

		if rel == "" {
			if hdr.Typeflag != tar.TypeDir {
				return manifest, nil, ErrInvalidEntry
			}

			continue
		}

		if count++; count > limits.Entries {
			return manifest, nil, ErrTooLarge
		}

		if left -= headerSize + max(hdr.Size, 0); left < 0 {
			return manifest, nil, ErrTooLarge
		}

		if err = entries.add(key, rel, hdr); err != nil {
			return manifest, nil, err
		}

		current.Files++

		if hdr.Typeflag == tar.TypeReg {
			n, err := io.Copy(io.Discard, archive.tr)

			if err != nil {
				return manifest, nil, damaged(err)
			}

			current.Size += n
		}
	}

	if len(stats) == 0 || len(stats) != len(manifest.Volumes) {
		return manifest, nil, ErrUnknownVolume
	}

	// The checksum of the compressed data comes at its very end
	padding, err := io.Copy(io.Discard, io.LimitReader(archive.gz, maxPadding+1))

	if err != nil {
		return manifest, nil, damaged(err)
	}

	if padding > maxPadding {
		return manifest, nil, ErrInvalidEntry
	}

	return manifest, stats, nil
}

// Paths of one volume seen so far. Only their hash is kept: a volume may have millions of them.
type entrySet struct {
	seed  maphash.Seed
	kinds map[uint64]entryKind
}

func newEntrySet() *entrySet {
	return &entrySet{seed: maphash.MakeSeed(), kinds: make(map[uint64]entryKind)}
}

func (s *entrySet) clear() { clear(s.kinds) }

func (s *entrySet) add(key, rel string, hdr *tar.Header) error {
	if err := s.addParents(rel); err != nil {
		return err
	}

	var kind entryKind

	switch hdr.Typeflag {
	case tar.TypeDir:
		kind = entryKindDir
	case tar.TypeReg, tar.TypeFifo:
		kind = entryKindFile
	case tar.TypeSymlink:
		kind = entryKindSymlink // Where it leads doesn't matter, as nothing is written through it
	case tar.TypeLink:
		linkKey, linkRel, err := splitEntry(hdr.Linkname)

		if err != nil || linkKey != key || linkRel == "" {
			return ErrInvalidEntry
		}

		if kind = s.kinds[s.hash(linkRel)]; kind != entryKindFile && kind != entryKindSymlink {
			return ErrUnsafeEntry // Not in this volume, or not yet
		}
	default:
		return ErrUnsafeEntry
	}

	hash := s.hash(rel)

	if existing, found := s.kinds[hash]; found && (existing != entryKindDir || kind != entryKindDir) {
		return ErrUnsafeEntry // The second would replace the first, or be written through it
	}

	s.kinds[hash] = kind

	return nil
}

func (s *entrySet) addParents(rel string) error {
	for i := strings.LastIndexByte(rel, '/'); i > 0; i = strings.LastIndexByte(rel[:i], '/') {
		hash := s.hash(rel[:i])
		kind, found := s.kinds[hash]

		if found && kind != entryKindDir {
			return ErrUnsafeEntry
		}

		if found {
			return nil // Its own parents were checked with it
		}

		s.kinds[hash] = entryKindDir
	}

	return nil
}

func (s *entrySet) hash(path string) uint64 { return maphash.String(s.seed, path) }

// Errors with a code come from the code that writes or limits what is read, the others from the archive.
func damaged(err error) error {
	if _, known := apperr.As[apperr.Error](err); known {
		return err
	}

	return apperr.Wrap(ErrDamaged, err)
}
