package main

import (
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"runtime"
)

const bookLimit = 4 << 20

func bookPath() (string, error) {
	root, err := os.UserConfigDir()
	if runtime.GOOS == "windows" {
		root = os.Getenv("LOCALAPPDATA")
	}
	if err != nil || !filepath.IsAbs(root) {
		return "", errors.New("로컬 저장 경로를 찾을 수 없습니다")
	}
	return filepath.Join(root, "StationLocal", "notebook.json"), nil
}

func (c *Console) LoadNotebook() (string, error) {
	path, err := bookPath()
	if err != nil {
		return "", err
	}
	return c.notebook.load(path)
}

func loadBook(path string) (string, error) {
	info, err := os.Lstat(path)
	if errors.Is(err, os.ErrNotExist) {
		return "", nil
	}
	if err != nil {
		return "", err
	}
	if !info.Mode().IsRegular() || info.Size() > bookLimit {
		return "", errors.New("저장된 자료를 확인해주세요")
	}
	raw, err := os.ReadFile(path)
	if err != nil {
		return "", err
	}
	if !json.Valid(raw) {
		return "", errors.New("저장 형식 오류")
	}
	return string(raw), nil
}

// Only explicit notebook fields are serialized by the client, never a terminal snapshot.
func (c *Console) SaveNotebook(raw string) error {
	path, err := bookPath()
	if err != nil {
		return err
	}
	return c.notebook.save(path, raw)
}

func saveBook(path, raw string) error {
	if raw == "" {
		err := os.Remove(path)
		if errors.Is(err, os.ErrNotExist) {
			return nil
		}
		return err
	}
	if len(raw) > bookLimit || !json.Valid([]byte(raw)) {
		return errors.New("저장 용량 또는 형식 오류")
	}
	dir := filepath.Dir(path)
	if err := os.MkdirAll(dir, 0700); err != nil {
		return err
	}
	f, err := os.CreateTemp(dir, ".book-*")
	if err != nil {
		return err
	}
	defer os.Remove(f.Name())
	_, err = f.WriteString(raw)
	if err == nil {
		err = f.Sync()
	}
	closeErr := f.Close()
	if err != nil {
		return err
	}
	if closeErr != nil {
		return closeErr
	}
	return os.Rename(f.Name(), path)
}
