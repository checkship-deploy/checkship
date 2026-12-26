package domaincheck

import (
	"bufio"
	"context"
	"errors"
	"net"
	"os"
	"slices"
	"strings"

	"math/rand/v2"

	"golang.org/x/net/dns/dnsmessage"
)

const typeCAA dnsmessage.Type = 257

var errNoNameserver = errors.New("no nameserver")

type caaRecord struct {
	tag   string
	value string
}

// Looks up the CAA records that apply to a name: those of the name itself, or of the closest
// parent that has some (RFC 8659), stopping before the top-level domain. Returns no records when
// none applies. Go's resolver can't query CAA, hence this small DNS client.
type caaLookup func(ctx context.Context, name string) ([]caaRecord, error)

// Queries the nameservers of /etc/resolv.conf, the same ones the system resolver uses.
func systemCAALookup(ctx context.Context, name string) ([]caaRecord, error) {
	servers, err := nameservers("/etc/resolv.conf")

	if err != nil {
		return nil, err
	}

	labels := strings.Split(strings.TrimSuffix(name, "."), ".")

	for i := 0; i < len(labels)-1; i++ {
		current := strings.Join(labels[i:], ".")
		records, err := queryCAA(ctx, servers, current)

		if err != nil {
			return nil, err
		}

		if len(records) > 0 {
			return records, nil
		}
	}

	return nil, nil
}

// Whether an answer is the one to a question, and says something: "no such name" does.
func checkHeader(header dnsmessage.Header, id uint16) error {
	if header.ID != id || !header.Response {
		return errors.New("unexpected dns answer")
	}

	if header.Truncated {
		return errors.New("truncated dns answer")
	}

	if header.RCode != dnsmessage.RCodeSuccess && header.RCode != dnsmessage.RCodeNameError {
		return errors.New("dns error: " + header.RCode.String())
	}

	return nil
}

func queryCAA(ctx context.Context, servers []string, name string) ([]caaRecord, error) {
	question, err := dnsmessage.NewName(name + ".")

	if err != nil {
		return nil, err
	}

	id := uint16(rand.Uint32())
	msg := dnsmessage.Message{
		Header:    dnsmessage.Header{ID: id, RecursionDesired: true},
		Questions: []dnsmessage.Question{{Name: question, Type: typeCAA, Class: dnsmessage.ClassINET}},
	}
	packet, err := msg.Pack()

	if err != nil {
		return nil, err
	}

	var lastErr error = errNoNameserver

	for _, server := range servers {
		answer, err := exchange(ctx, server, packet)

		if err != nil {
			lastErr = err
			continue
		}

		return parseCAA(answer, id)
	}

	return nil, lastErr
}

func exchange(ctx context.Context, server string, packet []byte) ([]byte, error) {
	var dialer net.Dialer
	conn, err := dialer.DialContext(ctx, "udp", net.JoinHostPort(server, "53"))

	if err != nil {
		return nil, err
	}

	defer conn.Close()

	if deadline, ok := ctx.Deadline(); ok {
		_ = conn.SetDeadline(deadline)
	}

	if _, err = conn.Write(packet); err != nil {
		return nil, err
	}

	buf := make([]byte, 4096)
	n, err := conn.Read(buf)

	if err != nil {
		return nil, err
	}

	return buf[:n], nil
}

// Reads the CAA records of a DNS answer. A failed lookup (other than "no such name") is an error,
// so an unreachable resolver never reads as "no CAA record".
func parseCAA(answer []byte, id uint16) ([]caaRecord, error) {
	var parser dnsmessage.Parser
	header, err := parser.Start(answer)

	if err != nil {
		return nil, err
	}

	if err = checkHeader(header, id); err != nil {
		return nil, err
	}

	if err = parser.SkipAllQuestions(); err != nil {
		return nil, err
	}

	var records []caaRecord

	for {
		h, err := parser.AnswerHeader()

		if errors.Is(err, dnsmessage.ErrSectionDone) {
			return records, nil
		}

		if err != nil {
			return nil, err
		}

		if h.Type != typeCAA {
			if err = parser.SkipAnswer(); err != nil {
				return nil, err
			}
			continue
		}

		body, err := parser.UnknownResource()

		if err != nil {
			return nil, err
		}

		if record, ok := decodeCAA(body.Data); ok {
			records = append(records, record)
		}
	}
}

// CAA RDATA: flags (1 byte), tag length (1 byte), tag, value.
func decodeCAA(data []byte) (caaRecord, bool) {
	if len(data) < 2 {
		return caaRecord{}, false
	}

	tagLen := int(data[1])

	if len(data) < 2+tagLen {
		return caaRecord{}, false
	}

	return caaRecord{
		tag:   strings.ToLower(string(data[2 : 2+tagLen])),
		value: string(data[2+tagLen:]),
	}, true
}

// What the CAA records of a domain mean for the certificates checkship asks for: from Let's
// Encrypt, proving the domain over HTTP (http-01).
type caaVerdict struct {
	allowed bool
	issuers []string // The authorities allowed, when Let's Encrypt isn't
	methods []string // The only ways Let's Encrypt may prove the domain, when http-01 isn't one
	account bool     // Only a given Let's Encrypt account may, and checkship can't tell if it's its own
}

// Reads the records that allow a (non wildcard) certificate. Without any "issue" record every
// authority may give one (RFC 8659 §4.2). One can also be limited to some ways of proving the
// domain and to an account (RFC 8657): "letsencrypt.org; validationmethods=dns-01".
func readCAA(records []caaRecord) caaVerdict {
	var (
		verdict caaVerdict
		isThere bool
	)

	for _, record := range records {
		if record.tag != "issue" {
			continue
		}

		isThere = true
		parts := strings.Split(record.value, ";")
		issuer := strings.TrimSpace(parts[0])

		if !strings.EqualFold(issuer, "letsencrypt.org") {
			verdict.issuers = append(verdict.issuers, issuer)
			continue
		}

		var (
			methods []string
			account bool
		)

		for _, part := range parts[1:] {
			key, value, _ := strings.Cut(part, "=")

			switch strings.ToLower(strings.TrimSpace(key)) {
			case "validationmethods":
				for _, method := range strings.Split(value, ",") {
					methods = append(methods, strings.ToLower(strings.TrimSpace(method)))
				}
			case "accounturi":
				account = true
			}
		}

		if len(methods) > 0 && !slices.Contains(methods, "http-01") {
			verdict.methods = append(verdict.methods, methods...)
			continue
		}

		if !account {
			return caaVerdict{allowed: true}
		}

		verdict.account = true
	}

	if !isThere || verdict.account {
		return caaVerdict{allowed: true, account: verdict.account}
	}

	return verdict
}

func nameservers(path string) ([]string, error) {
	file, err := os.Open(path)

	if err != nil {
		return nil, err
	}

	defer file.Close()

	var servers []string
	scanner := bufio.NewScanner(file)

	for scanner.Scan() {
		fields := strings.Fields(scanner.Text())

		if len(fields) >= 2 && fields[0] == "nameserver" {
			servers = append(servers, fields[1])
		}
	}

	if len(servers) == 0 {
		return nil, errNoNameserver
	}

	return servers, scanner.Err()
}
