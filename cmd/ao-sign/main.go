// Offline release utility. The private key is never bundled with AO.
package main

import (
	"crypto/ed25519"
	"crypto/rand"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	d "station.local/desktop/internal/distribution"
)

func check(err error) {
	if err != nil {
		panic(err)
	}
}
func main() {
	home, err := os.UserHomeDir()
	check(err)
	dir := filepath.Join(home, ".config", "ao-desktop-release")
	path := filepath.Join(dir, "signing.key")
	if len(os.Args) != 2 {
		panic("usage: ao-sign init | ao-sign <release directory>")
	}
	if os.Args[1] == "init" {
		check(os.MkdirAll(dir, 0700))
		f, err := os.OpenFile(path, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0600)
		check(err)
		public, private, err := ed25519.GenerateKey(rand.Reader)
		check(err)
		_, err = f.Write(private.Seed())
		check(err)
		check(f.Close())
		fmt.Println(base64.StdEncoding.EncodeToString(public))
		return
	}
	seed, err := os.ReadFile(path)
	check(err)
	if len(seed) != ed25519.SeedSize {
		panic("invalid signing key")
	}
	zip, err := os.ReadFile(filepath.Join(os.Args[1], d.Zip(d.Current)))
	check(err)
	m := d.Manifest{Version: d.Current, SHA256: d.Digest(zip)}
	m.Signature = base64.StdEncoding.EncodeToString(ed25519.Sign(ed25519.NewKeyFromSeed(seed), m.Payload()))
	check(m.Verify(d.PublicKey))
	data, err := json.MarshalIndent(m, "", "  ")
	check(err)
	check(os.WriteFile(filepath.Join(os.Args[1], d.File), append(data, '\n'), 0644))
}
