package main

import (
	"bytes"
	"encoding/base64"
	"errors"
	"image"
	_ "image/jpeg"
	_ "image/png"
	"io"
	"os"
	"path/filepath"
	"strings"
)

// Only after an explicit click. No URL fetches, SVG, arbitrary files, or traversal.
func (c *Console) AgentImage(id, path string) (string, error) {
	c.mu.Lock()
	t := c.threads[id]
	c.mu.Unlock()
	bad := errors.New("선택한 폴더 안에 있는 4MB 이하 PNG 또는 JPEG만 열 수 있습니다")
	if t == nil || t.wsl != nil || path == "" || strings.Contains(path, "://") || strings.HasPrefix(path, "//") || strings.HasPrefix(path, "\\\\") {
		return "", bad
	}
	if filepath.IsAbs(path) {
		v, err := filepath.Rel(t.dir, path)
		if err != nil {
			return "", bad
		}
		path = v
	}
	ext := strings.ToLower(filepath.Ext(path))
	if !filepath.IsLocal(path) || (ext != ".png" && ext != ".jpeg" && ext != ".jpg") {
		return "", bad
	}
	root, err := os.OpenRoot(t.dir)
	if err != nil {
		return "", bad
	}
	defer root.Close()
	info, err := root.Stat(path)
	if err != nil || !info.Mode().IsRegular() || info.Size() > 4<<20 {
		return "", bad
	}
	f, err := root.Open(path)
	if err != nil {
		return "", bad
	}
	defer f.Close()
	data, err := io.ReadAll(io.LimitReader(f, (4<<20)+1))
	if err != nil || len(data) > 4<<20 {
		return "", bad
	}
	config, kind, err := image.DecodeConfig(bytes.NewReader(data))
	if err != nil || (kind != "png" && kind != "jpeg") || config.Width > 8192 || config.Height > 8192 || int64(config.Width)*int64(config.Height) > 16000000 {
		return "", bad
	}
	return "data:image/" + kind + ";base64," + base64.StdEncoding.EncodeToString(data), nil
}
