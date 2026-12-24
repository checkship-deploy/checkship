package domain_test

import (
	"strings"
	"testing"

	"github.com/checkship-deploy/checkship/internal/auth/domain"
	"github.com/checkship-deploy/checkship/pkg/assert"
)

func Test_CheckNewPassword(t *testing.T) {
	tests := []struct {
		password string
		expected error
	}{
		{"", domain.ErrPasswordTooShort},
		{strings.Repeat("a", 14), domain.ErrPasswordTooShort},
		{strings.Repeat("é", 14), domain.ErrPasswordTooShort}, // 28 bytes, still 14 characters
		{strings.Repeat("a", 15), nil},
		{"four quiet river stones", nil},
		{strings.Repeat("a", 72), nil},
		{strings.Repeat("a", 73), domain.ErrPasswordTooLong},
		{strings.Repeat("é", 37), domain.ErrPasswordTooLong}, // 74 bytes
	}

	for _, test := range tests {
		t.Run(test.password, func(t *testing.T) {
			err := domain.CheckNewPassword(test.password)

			if test.expected == nil {
				assert.Nil(t, err)
				return
			}

			assert.ErrorIs(t, test.expected, err)
		})
	}
}

func Test_IsPasswordEmail(t *testing.T) {
	assert.True(t, domain.IsPasswordEmail("John@Doe.com", "john@doe.com"))
	assert.False(t, domain.IsPasswordEmail("four quiet river stones", "john@doe.com"))
}
