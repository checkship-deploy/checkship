package git

import (
	"bytes"
	"testing"

	"github.com/checkship-deploy/checkship/pkg/assert"
)

func Test_ProgressLines(t *testing.T) {
	t.Run("should keep only the last state of a line redrawn in place", func(t *testing.T) {
		var out bytes.Buffer
		p := &progressLines{out: &out}

		// Cut anywhere, as it comes from the network
		for _, part := range []string{
			"Enumerating objects: 20, done.\nCounting objects:  50% (10/20)\rCount",
			"ing objects: 100% (20/20)\r",
			"Counting objects: 100% (20/20), done.\nTotal 20\r\n",
		} {
			n, err := p.Write([]byte(part))
			assert.Nil(t, err)
			assert.Equal(t, len(part), n)
		}

		assert.Nil(t, p.Flush())
		assert.Equal(t, "Enumerating objects: 20, done.\nCounting objects: 100% (20/20), done.\nTotal 20\n", out.String())
	})

	t.Run("should write the last line even without its end", func(t *testing.T) {
		var out bytes.Buffer
		p := &progressLines{out: &out}

		_, err := p.Write([]byte("Compressing objects: 40%"))
		assert.Nil(t, err)
		assert.Equal(t, "", out.String())
		assert.Nil(t, p.Flush())
		assert.Nil(t, p.Flush())
		assert.Equal(t, "Compressing objects: 40%\n", out.String())
	})
}
