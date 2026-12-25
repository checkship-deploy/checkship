package volumearchive_test

import (
	"archive/tar"
	"bytes"
	"io"
	"testing"

	"github.com/checkship-deploy/checkship/pkg/assert"
	"github.com/checkship-deploy/checkship/pkg/volumearchive"
)

func Test_Check(t *testing.T) {
	limits := volumearchive.Limits{Unpacked: 1 << 20, Entries: 100}
	make := func(keys []string, entries ...entry) []byte {
		m := manifest(keys...)
		m.Format = volumearchive.FormatVersion
		return rawArchive(t, &m, entries...)
	}
	root := func(key string) entry { return entry{name: "volumes/" + key, typ: tar.TypeDir} }
	file := func(name string) entry { return entry{name: "volumes/" + name, typ: tar.TypeReg, body: "x"} }

	t.Run("should accept what checkship writes, and count it", func(t *testing.T) {
		var buf bytes.Buffer
		w, _ := volumearchive.NewWriter(&buf, manifest("dbdata", "empty"))
		written, err := w.AddVolume("dbdata", dockerTar(t,
			entry{name: "v", typ: tar.TypeDir},
			entry{name: "v/base", typ: tar.TypeDir},
			entry{name: "v/base/1", typ: tar.TypeReg, body: "rows"},
			entry{name: "v/base/hard", typ: tar.TypeLink, linkname: "v/base/1"},
			entry{name: "v/latest", typ: tar.TypeSymlink, linkname: "/var/lib/data/base/1"},
			entry{name: "v/dangling", typ: tar.TypeSymlink, linkname: "../../nowhere"},
			entry{name: "v/dangling2", typ: tar.TypeLink, linkname: "v/dangling"},
			entry{name: "v/pipe", typ: tar.TypeFifo},
		), "v")
		assert.Nil(t, err)
		_, err = w.AddVolume("empty", dockerTar(t, entry{name: "v", typ: tar.TypeDir}), "v")
		assert.Nil(t, err)
		_, err = w.Close()
		assert.Nil(t, err)

		m, stats, err := volumearchive.Check(bytes.NewReader(buf.Bytes()), limits)

		assert.Nil(t, err)
		assert.Equal(t, "blog", m.AppName)
		assert.HasLength(t, 2, stats)
		assert.Equal(t, written, stats[0])
	})

	t.Run("should refuse what could be written outside of its volume, or twice", func(t *testing.T) {
		link := entry{name: "volumes/a/dir", typ: tar.TypeSymlink, linkname: "/etc"}
		for name, entries := range map[string][]entry{
			"through a link":             {root("a"), link, file("a/dir/passwd")},
			"deep through a link":        {root("a"), link, file("a/dir/x/y/passwd")},
			"through a file":             {root("a"), file("a/dir"), file("a/dir/passwd")},
			"a link over a folder":       {root("a"), file("a/dir/ok"), link},
			"a file twice":               {root("a"), file("a/f"), file("a/f")},
			"a hard link to nothing":     {root("a"), {name: "volumes/a/l", typ: tar.TypeLink, linkname: "volumes/a/none"}},
			"a hard link to a folder":    {root("a"), file("a/d/f"), {name: "volumes/a/l", typ: tar.TypeLink, linkname: "volumes/a/d"}},
			"a hard link through a link": {root("a"), link, {name: "volumes/a/l", typ: tar.TypeLink, linkname: "volumes/a/dir/shadow"}},
			"a block device":             {root("a"), {name: "volumes/a/sda", typ: tar.TypeBlock}},
			"a character device":         {root("a"), {name: "volumes/a/mem", typ: tar.TypeChar}},
		} {
			_, _, err := volumearchive.Check(bytes.NewReader(make([]string{"a"}, entries...)), limits)
			assert.ErrorIs(t, volumearchive.ErrUnsafeEntry, err, name)
		}
	})

	t.Run("should refuse volumes that are missing or in pieces", func(t *testing.T) {
		_, _, err := volumearchive.Check(bytes.NewReader(make([]string{"a", "b"}, root("a"), file("a/f"))), limits)
		assert.ErrorIs(t, volumearchive.ErrUnknownVolume, err)

		_, _, err = volumearchive.Check(bytes.NewReader(make(nil)), limits)
		assert.NotNil(t, err)

		split := make([]string{"a", "b"}, root("a"), file("a/1"), root("b"), file("b/1"), file("a/2"))
		_, _, err = volumearchive.Check(bytes.NewReader(split), limits)
		assert.ErrorIs(t, volumearchive.ErrVolumeWritten, err)
	})

	t.Run("should refuse an archive that unpacks to much more than its size", func(t *testing.T) {
		bomb := make([]string{"a"}, root("a"), entry{name: "volumes/a/zeros", typ: tar.TypeReg, body: string(bytes.Repeat([]byte{0}, 2<<20))})
		assert.True(t, len(bomb) < 10_000)
		_, _, err := volumearchive.Check(bytes.NewReader(bomb), limits)
		assert.ErrorIs(t, volumearchive.ErrTooLarge, err)

		_, _, err = volumearchive.Check(bytes.NewReader(make([]string{"a"}, root("a"), file("a/1"), file("a/2"))), volumearchive.Limits{Unpacked: 1 << 20, Entries: 1})
		assert.ErrorIs(t, volumearchive.ErrTooLarge, err)
	})

	t.Run("should refuse an archive that is cut or damaged", func(t *testing.T) {
		data := make([]string{"a"}, root("a"), file("a/1"))
		_, _, err := volumearchive.Check(bytes.NewReader(data[:len(data)-10]), limits)
		assert.ErrorIs(t, volumearchive.ErrDamaged, err)

		data[len(data)-6] ^= 0xff // The checksum at the end
		_, _, err = volumearchive.Check(bytes.NewReader(data), limits)
		assert.ErrorIs(t, volumearchive.ErrDamaged, err)
	})

	t.Run("should not restore a volume in pieces or missing as if it was whole", func(t *testing.T) {
		for name, data := range map[string][]byte{
			"in pieces": make([]string{"a", "b"}, root("a"), file("a/1"), root("b"), file("b/1"), file("a/2")),
			"missing":   make([]string{"a", "b"}, root("a"), file("a/1")),
		} {
			r, err := volumearchive.Open(bytes.NewReader(data))
			assert.Nil(t, err)
			err = r.Volumes(nil, func(_ string, _ *volumearchive.RootInfo, content io.Reader) error {
				_, err := io.Copy(io.Discard, content)
				return err
			})
			assert.NotNil(t, err, name)
		}
	})
}
