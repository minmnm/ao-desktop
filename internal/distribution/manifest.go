// Package distribution describes the single signed Windows release channel.
package distribution

import (
	"crypto/ed25519"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"errors"
	"regexp"
	"strconv"
	"strings"
)

const File = "AO-Windows-x64.json"
const Current = "0.16.0"
const PublicKey = "ZYeusDQ9KqulTi5A6SMrnDr4dZIcDLMbhdJFnUAIphw="

type Manifest struct {
	Version   string `json:"version"`
	SHA256    string `json:"sha256"`
	Signature string `json:"signature"`
}

var version = regexp.MustCompile(`^(0|[1-9][0-9]{0,5})\.(0|[1-9][0-9]{0,5})\.(0|[1-9][0-9]{0,5})$`)

func Valid(v string) bool { return version.MatchString(v) }
func Newer(v, current string) bool {
	if !Valid(v) || !Valid(current) {
		return false
	}
	old := strings.Split(current, ".")
	for i, s := range strings.Split(v, ".") {
		a, _ := strconv.Atoi(s)
		b, _ := strconv.Atoi(old[i])
		if a != b {
			return a > b
		}
	}
	return false
}
func Zip(v string) string       { return "AO-" + v + "-Windows-x64.zip" }
func Digest(data []byte) string { h := sha256.Sum256(data); return hex.EncodeToString(h[:]) }
func (m Manifest) Payload() []byte {
	return []byte("ao-desktop/windows/amd64/v1\n" + m.Version + "\n" + m.SHA256 + "\n")
}
func (m Manifest) Verify(public string) error {
	key, e := base64.StdEncoding.DecodeString(public)
	sig, err := base64.StdEncoding.DecodeString(m.Signature)
	hash, bad := hex.DecodeString(m.SHA256)
	if !Valid(m.Version) || e != nil || err != nil || bad != nil || len(hash) != 32 || len(key) != ed25519.PublicKeySize || !ed25519.Verify(key, m.Payload(), sig) {
		return errors.New("AO 배포 서명을 확인할 수 없어 업데이트를 중단했습니다.")
	}
	return nil
}
