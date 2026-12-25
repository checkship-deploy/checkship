package domain

import (
	"github.com/checkship-deploy/checkship/pkg/apperr"
	"github.com/checkship-deploy/checkship/pkg/volumearchive"
)

var (
	ErrNoVolumes             = apperr.New("no_volumes")
	ErrVolumeNotFound        = apperr.New("volume_not_found")
	ErrHelperImagePullFailed = apperr.New("helper_image_pull_failed")
	ErrVolumeCopyFailed      = apperr.New("volume_copy_failed")
	ErrServerDiskFull        = apperr.New("server_disk_full") // Where checkship keeps the archives
	ErrTargetDiskFull        = apperr.New("target_disk_full") // Where the volumes are
	ErrVolumeShared          = apperr.New("volume_shared")    // Another environment or application uses it
)

type (
	// A named volume declared by an application environment, as it exists on a target.
	VolumeInfo struct {
		Key        string   // Name in compose.yml
		DockerName string   // Name on the Docker host
		Driver     string   // Volume driver, "local" most of the time
		Services   []string // Services mounting it, sorted
	}

	// What the provider needs to copy volumes out of a target.
	BackupVolumesOptions struct {
		Manifest       volumearchive.Manifest // Written in the archive, volumes and skipped mounts are filled by the provider
		Volumes        []string               // Keys to copy, every volume if empty
		StopContainers bool                   // Stop the environment's running containers during the copy
		HelperImage    string                 // Image used to mount each volume
		LeaveStopped   bool                   // Once the copy worked: the volumes are removed right after
		Interruptible
	}

	// What lets a job that was cut off (checkship stopped or updated) finish what it had started.
	Interruptible struct {
		Owner   string               // Backup or restore the helper containers work for: those it left are removed
		Stopped []string             // Containers an earlier run stopped, started again with the others
		OnStop  func([]string) error // Called with every container that is about to be stopped, then with none once they run again
	}

	BackupVolumesResult struct {
		Manifest volumearchive.Manifest
		Summary  volumearchive.Summary
		// Services that didn't start again after the copy
		NotRunning []string
	}

	// What the provider needs to put volumes back on a target. The containers using
	// them are always stopped while their files are replaced.
	RestoreVolumesOptions struct {
		ProjectName string   // Compose project of the destination, used to name volumes created by the restore
		Volumes     []string // Keys to restore, every volume the destination declares if empty
		HelperImage string
		Dirty       bool                    // An earlier run was cut off while it replaced volumes
		Sizes       map[string]int64        // Room each volume needs. Nothing is touched if they don't fit
		OnStep      func(RestoreStep) error // Called when it gets to the containers and to the volumes
		Interruptible
	}

	RestoreVolumesResult struct {
		Restored []string
		// Volumes that existed before and were emptied. When it fails with some of them, the containers are
		// left stopped: they must not start on half of their data.
		Touched []string
		// Services that don't stay up with the restored data
		NotRunning []string
	}
)

type (
	// What the built-in storage needs to run on a target.
	BuiltinStorageSpec struct {
		Image     string
		AccessKey string
		SecretKey string
	}

	// One way to reach the built-in storage. Candidates are tried in order.
	StorageEndpoint struct {
		Address string // host[:port]
		UseSSL  bool
	}
)
