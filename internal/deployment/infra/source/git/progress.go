package git

import "io"

// Git redraws its progress in place, with carriage returns: in a log, a hundred
// updates end up on one line. Only the last state of each line is written.
type progressLines struct {
	out      io.Writer
	line     []byte
	returned bool // The next character starts the line again
}

func (p *progressLines) Write(data []byte) (int, error) {
	for _, c := range data {
		switch c {
		case '\r':
			p.returned = true
			continue
		case '\n':
			p.returned = false

			if err := p.Flush(); err != nil {
				return 0, err
			}

			continue
		}

		if p.returned {
			p.line = p.line[:0]
			p.returned = false
		}

		p.line = append(p.line, c)
	}

	return len(data), nil
}

// Writes what is left when the last line has no end.
func (p *progressLines) Flush() error {
	if len(p.line) == 0 {
		return nil
	}

	_, err := p.out.Write(append(p.line, '\n'))
	p.line = p.line[:0]

	return err
}
