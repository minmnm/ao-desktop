package main

import (
	"archive/zip"
	"bytes"
	"context"
	"crypto/ed25519"
	"crypto/rand"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"net/url"
	"os"
	"path/filepath"
	"testing"

	d "station.local/desktop/internal/distribution"
)

func TestVerifiedUpdate(t *testing.T) {
	pub, priv, _ := ed25519.GenerateKey(rand.Reader)
	public := base64.StdEncoding.EncodeToString(pub)
	makeZip := func(name string) []byte {
		var data bytes.Buffer
		z := zip.NewWriter(&data)
		f, _ := z.Create(name)
		fmt.Fprint(f, "MZnew")
		z.Close()
		return data.Bytes()
	}
	payload := makeZip("AO.exe")
	m := d.Manifest{Version: "0.17.0"}
	sign := func() {
		m.SHA256 = d.Digest(payload)
		m.Signature = base64.StdEncoding.EncodeToString(ed25519.Sign(priv, m.Payload()))
	}
	sign()
	calls := 0
	fetch := func(_ context.Context, p string, limit int64) ([]byte, error) {
		calls++
		switch p {
		case "latest/download/AO-Windows-x64.json":
			return json.Marshal(m)
		case "download/v0.17.0/AO-0.17.0-Windows-x64.zip":
			return payload, nil
		}
		t.Fatal(p)
		return nil, nil
	}
	notice := ""
	run := func(v string) (string, []byte, error) {
		calls = 0
		notice = ""
		return fetchUpdate(context.Background(), fetch, public, v, func(version string) {
			if calls != 1 || notice != "" {
				t.Fatal("version announcement timing")
			}
			notice = version
		})
	}
	for _, v := range []string{"0.17.0", "1.0.0", "0.17.1"} {
		if _, exe, err := run(v); err != nil || exe != nil || calls != 1 || notice != "" {
			t.Fatal("rollback or redundant download", v, err)
		}
	}
	v, exe, err := run("0.16.0")
	if err != nil || v != m.Version || notice != m.Version || string(exe) != "MZnew" || calls != 2 {
		t.Fatal(v, err)
	}
	dir := t.TempDir()
	path := filepath.Join(dir, "AO.exe")
	os.WriteFile(path, []byte("old"), 0600)
	info, _ := os.Stat(path)
	if err := installUpdate(path, info, exe); err != nil {
		t.Fatal(err)
	}
	if err := installUpdate(path, info, exe); err == nil {
		t.Fatal("stale executable replaced twice")
	}
	backup, _ := filepath.Glob(filepath.Join(dir, "*.previous"))
	if len(backup) != 1 {
		t.Fatal(backup)
	}
	for name, want := range map[string]string{path: "MZnew", backup[0]: "old"} {
		got, _ := os.ReadFile(name)
		if string(got) != want {
			t.Fatal(name, string(got))
		}
	}
	m.Version = "0.19.0"
	if _, _, err := run("0.16.0"); err == nil || calls != 1 || notice != "" {
		t.Fatal("forged version accepted")
	}
	m.Version = "0.17.0"
	payload = append(payload, 1)
	if _, _, err := run("0.16.0"); err == nil {
		t.Fatal("modified ZIP accepted")
	}
	payload = makeZip("../AO.exe")
	sign()
	if _, _, err := run("0.16.0"); err == nil {
		t.Fatal("path traversal")
	}
}
func TestUpdateOptIn(t *testing.T) {
	u := &Updater{file: filepath.Join(t.TempDir(), "settings", "github-updates.enabled")}
	if u.Status().Enabled {
		t.Fatal("unexpected network opt-in")
	}
	if v, e := u.Check(); e != nil || v != "" {
		t.Fatal(v, e)
	}
	if u.SetAutomatic(true) != nil || !u.Status().Enabled {
		t.Fatal("enable")
	}
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	u.cancel = cancel
	if u.SetAutomatic(false) != nil || u.Status().Enabled || ctx.Err() == nil {
		t.Fatal("disable and cancel")
	}
	for _, raw := range []string{"https://github.com/other/project/releases/", "http://github.com/minmnm/ao-desktop/releases/latest", "https://release-assets.githubusercontent.com.example.org/", "https://github.com@other.example/"} {
		address, _ := url.Parse(raw)
		if allowedAsset(address) {
			t.Fatal(raw)
		}
	}
	if !d.Newer("1.10.0", "1.9.9") || d.Valid("1.0.0/../evil") || d.Valid("1.0.0-beta") {
		t.Fatal("invalid version ordering")
	}
}
