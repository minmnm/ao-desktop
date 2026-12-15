package main

import (
	"archive/zip"
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"sync"
	"time"

	d "station.local/desktop/internal/distribution"
)

const releases = "https://github.com/minmnm/ao-desktop/releases/"
const maxZip = 48 << 20
const maxExe = 96 << 20

var errNetwork = errors.New("GitHub에 연결할 수 없습니다. 네트워크 설정과 사내 정책을 확인하세요.")
var errBadRelease = errors.New("배포 파일 검증에 실패해 기존 버전을 유지했습니다.")
var errInstall = errors.New("AO 폴더에 쓸 수 없거나 파일이 사용 중입니다. 기존 버전을 유지했습니다.")

func allowedAsset(u *url.URL) bool {
	if u.Scheme != "https" || u.User != nil {
		return false
	}
	switch u.Host {
	case "github.com":
		return strings.HasPrefix(u.Path, "/minmnm/ao-desktop/releases/")
	case "release-assets.githubusercontent.com", "objects.githubusercontent.com":
		return true
	}
	return false
}
func getAsset(ctx context.Context, path string, limit int64) ([]byte, error) {
	req, err := http.NewRequestWithContext(ctx, "GET", releases+path, nil)
	if err != nil || !allowedAsset(req.URL) {
		return nil, errNetwork
	}
	req.Header.Set("User-Agent", "AO-Desktop-Updater")
	client := http.Client{Timeout: 75 * time.Second, CheckRedirect: func(r *http.Request, via []*http.Request) error {
		if len(via) > 5 || !allowedAsset(r.URL) {
			return errNetwork
		}
		r.Header.Del("Referer")
		return nil
	}}
	res, err := client.Do(req)
	if err != nil {
		return nil, errNetwork
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return nil, errNetwork
	}
	if res.ContentLength > limit {
		return nil, errBadRelease
	}
	data, err := io.ReadAll(io.LimitReader(res.Body, limit+1))
	if err != nil {
		return nil, errNetwork
	}
	if int64(len(data)) > limit {
		return nil, errBadRelease
	}
	return data, nil
}

type fetchAsset func(context.Context, string, int64) ([]byte, error)

func fetchUpdate(ctx context.Context, fetch fetchAsset, public, current string, notify func(string)) (string, []byte, error) {
	raw, err := fetch(ctx, "latest/download/"+d.File, 4096)
	if err != nil {
		return "", nil, err
	}
	var manifest d.Manifest
	if json.Unmarshal(raw, &manifest) != nil {
		return "", nil, errBadRelease
	}
	if err := manifest.Verify(public); err != nil {
		return "", nil, err
	}
	v := manifest.Version
	if !d.Newer(v, current) {
		return current, nil, nil
	}
	// Only a signed, newer release can trigger the downloading notice.
	if notify != nil && ctx.Err() == nil {
		notify(v)
	}
	payload, err := fetch(ctx, "download/v"+v+"/"+d.Zip(v), maxZip)
	if err != nil {
		return "", nil, err
	}
	if d.Digest(payload) != manifest.SHA256 {
		return "", nil, errBadRelease
	}
	z, err := zip.NewReader(bytes.NewReader(payload), int64(len(payload)))
	if err != nil || len(z.File) > 32 {
		return "", nil, errBadRelease
	}
	var exe []byte
	for _, f := range z.File {
		// No archive paths are ever used as filesystem destinations.
		if f.Name != "AO.exe" {
			continue
		}
		if exe != nil || !f.Mode().IsRegular() || f.UncompressedSize64 > maxExe {
			return "", nil, errBadRelease
		}
		stream, err := f.Open()
		if err != nil {
			return "", nil, errBadRelease
		}
		exe, err = io.ReadAll(io.LimitReader(stream, maxExe+1))
		stream.Close()
		if err != nil || len(exe) > maxExe || !bytes.HasPrefix(exe, []byte("MZ")) {
			return "", nil, errBadRelease
		}
	}
	if exe == nil {
		return "", nil, errBadRelease
	}
	return v, exe, nil
}

// Replace only this running portable executable. Do not terminate sessions,
// invoke a shell, request elevation or run the downloaded image.
func installUpdate(path string, initial os.FileInfo, exe []byte) error {
	info, err := os.Lstat(path)
	if err != nil || initial == nil || !info.Mode().IsRegular() || !os.SameFile(info, initial) {
		return errInstall
	}
	tmp, err := os.CreateTemp(filepath.Dir(path), ".ao-update-*")
	if err != nil {
		return errInstall
	}
	defer os.Remove(tmp.Name())
	if _, err = tmp.Write(exe); err == nil {
		err = tmp.Sync()
	}
	if e := tmp.Close(); err != nil || e != nil {
		return errInstall
	}
	// Use a unique backup so an unrelated file is never overwritten.
	backup := tmp.Name() + ".previous"
	if os.Rename(path, backup) != nil {
		return errInstall
	}
	if os.Rename(tmp.Name(), path) != nil {
		if os.Rename(backup, path) != nil {
			return errors.New("교체하지 못했습니다. AO 폴더의 " + filepath.Base(backup) + " 파일을 AO.exe로 복원하세요.")
		}
		return errInstall
	}
	return nil
}

type UpdateStatus struct {
	Enabled bool   `json:"enabled"`
	Pending string `json:"pending"`
}
type Updater struct {
	mu         sync.Mutex
	file, path string
	initial    os.FileInfo
	running    bool
	cancel     context.CancelFunc
	pending    string
	digest     string
	restart    bool
	notify     func(string)
	quit       func()
}

func newUpdater() *Updater {
	u := &Updater{}
	if runtime.GOOS != "windows" || runtime.GOARCH != "amd64" {
		return u
	}
	path, err := os.Executable()
	if err != nil || !strings.EqualFold(filepath.Base(path), "AO.exe") {
		return u
	}
	info, err := os.Lstat(path)
	if err != nil || !info.Mode().IsRegular() {
		return u
	}
	book, err := bookPath()
	if err != nil {
		return u
	}
	u.file = filepath.Join(filepath.Dir(book), "github-updates.enabled")
	f, err := os.Open(path)
	if err != nil {
		return &Updater{}
	}
	initial, err := f.Stat()
	f.Close()
	if err != nil {
		return &Updater{}
	}
	u.path, u.initial = path, initial
	return u
}
func (u *Updater) enabled() bool {
	if u.file == "" {
		return false
	}
	info, err := os.Lstat(u.file)
	if err != nil || !info.Mode().IsRegular() || info.Size() != 2 {
		return false
	}
	b, err := os.ReadFile(u.file)
	return err == nil && string(b) == "on"
}
func (u *Updater) Status() UpdateStatus {
	u.mu.Lock()
	defer u.mu.Unlock()
	return UpdateStatus{u.enabled(), u.pending}
}
func (u *Updater) SetAutomatic(on bool) error {
	u.mu.Lock()
	defer u.mu.Unlock()
	if u.file == "" {
		return errors.New("Windows x64에서 압축을 푼 AO.exe를 실행해 주세요.")
	}
	if !on {
		if u.cancel != nil {
			u.cancel()
		}
		if err := os.Remove(u.file); err != nil && !os.IsNotExist(err) {
			return errors.New("설정을 해제할 수 없습니다.")
		}
		return nil
	}
	if u.enabled() {
		return nil
	}
	if os.MkdirAll(filepath.Dir(u.file), 0700) != nil {
		return errors.New("업데이트 설정을 저장할 수 없습니다.")
	}
	f, err := os.OpenFile(u.file, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if err != nil {
		return errors.New("업데이트 설정을 저장할 수 없습니다.")
	}
	_, err = f.WriteString("on")
	if e := f.Close(); err != nil || e != nil {
		os.Remove(u.file)
		return errors.New("업데이트 설정을 저장할 수 없습니다.")
	}
	return nil
}
func (u *Updater) Check() (string, error) {
	u.mu.Lock()
	if !u.enabled() || u.running || u.pending != "" {
		defer u.mu.Unlock()
		return u.pending, nil
	}
	ctx, cancel := context.WithCancel(context.Background())
	u.running, u.cancel = true, cancel
	u.mu.Unlock()
	v, exe, err := fetchUpdate(ctx, getAsset, d.PublicKey, d.Current, u.notify)
	u.mu.Lock()
	defer u.mu.Unlock()
	defer cancel()
	u.running = false
	u.cancel = nil
	if ctx.Err() != nil || !u.enabled() {
		return "", nil
	}
	if err != nil || exe == nil {
		return "", err
	}
	if err := installUpdate(u.path, u.initial, exe); err != nil {
		return "", err
	}
	u.digest = d.Digest(exe)
	u.pending = v
	return v, nil
}

// Avoid interrupting the short swap window when the user closes the app.
func (u *Updater) shutdown() {
	u.mu.Lock()
	defer u.mu.Unlock()
	if u.cancel != nil {
		u.cancel()
	}
	u.file = ""
}

// Only the verified replacement of this executable can be relaunched.
func (u *Updater) verified() bool {
	if u.pending == "" || u.digest == "" {
		return false
	}
	info, e := os.Lstat(u.path)
	if e != nil || !info.Mode().IsRegular() || info.Size() > maxExe {
		return false
	}
	data, e := os.ReadFile(u.path)
	return e == nil && d.Digest(data) == u.digest
}
func (u *Updater) Restart() error {
	u.mu.Lock()
	defer u.mu.Unlock()
	if u.restart || u.quit == nil || !u.verified() {
		return errors.New("새 실행 파일을 확인할 수 없습니다.")
	}
	u.restart = true
	go u.quit()
	return nil
}
func (u *Updater) restarting() bool { u.mu.Lock(); defer u.mu.Unlock(); return u.restart }
func (u *Updater) relaunch() error {
	if !u.restarting() {
		return nil
	}
	if !u.verified() {
		return errBadRelease
	}
	return exec.Command(u.path).Start()
}
