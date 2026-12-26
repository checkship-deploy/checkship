package archive

import (
	"errors"
	"io"
	"os"
	"strings"
	"testing"
	"testing/iotest"

	"github.com/checkship-deploy/checkship/internal/deployment/infra/artifact"
	"github.com/checkship-deploy/checkship/pkg/assert"
)

type dataDir string

func (d dataDir) DataDir() string                   { return string(d) }
func (dataDir) MaxDeploymentArchiveFileSize() int64 { return 1 << 20 }

func Test_Store(t *testing.T) {
	t.Run("should leave nothing behind when the copy fails half-way", func(t *testing.T) {
		dir := t.TempDir()
		cut := errors.New("connection lost")

		_, err := (&service{options: dataDir(dir)}).
			store("my-app", io.MultiReader(strings.NewReader("the start"), iotest.ErrReader(cut)))

		assert.ErrorIs(t, cut, err)
		entries, err := os.ReadDir(artifact.ArchivesPath(dir, "my-app"))
		assert.Nil(t, err)
		assert.HasLength(t, 0, entries)
	})
}
