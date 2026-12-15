package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"math"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"time"
)

func codexHome() string {
	if p := os.Getenv("CODEX_HOME"); filepath.IsAbs(p) {
		return p
	}
	h, err := os.UserHomeDir()
	if err != nil {
		return ""
	}
	return filepath.Join(h, ".codex")
}

func (c *Console) CodexModels() []string {
	out := []string{}
	home := codexHome()
	if home == "" {
		return out
	}
	f, err := os.Open(filepath.Join(home, "models_cache.json"))
	if err != nil {
		return out
	}
	defer f.Close()
	var cache struct {
		Models []struct{ Slug, Visibility string }
	}
	if json.NewDecoder(io.LimitReader(f, 8<<20)).Decode(&cache) != nil {
		return out
	}
	for _, m := range cache.Models {
		if m.Visibility == "list" && modelID.MatchString(m.Slug) {
			out = append(out, m.Slug)
		}
	}
	return out
}

type quotaWindow struct {
	Used    *float64 `json:"used_percent"`
	Minutes int      `json:"window_minutes"`
	Reset   int64    `json:"resets_at"`
}
type CodexReading struct {
	At        int64  `json:"at"`
	Remaining int    `json:"value"`
	Reset     int64  `json:"reset"`
	Label     string `json:"label"`
}

// Return only typed usage metadata, never transcript content, paths, or account details.
func readRateLine(line []byte, now time.Time) []CodexReading {
	var event struct {
		Timestamp time.Time
		Type      string
		Payload   struct {
			Type   string
			Limits struct {
				ID                 string `json:"limit_id"`
				Primary, Secondary *quotaWindow
			} `json:"rate_limits"`
		}
	}
	if json.Unmarshal(line, &event) != nil || event.Type != "event_msg" || event.Payload.Type != "token_count" || now.Sub(event.Timestamp) > 24*time.Hour || event.Timestamp.After(now.Add(time.Minute)) {
		return nil
	}
	limits := event.Payload.Limits
	if limits.ID != "" && limits.ID != "codex" {
		return nil
	}
	var out []CodexReading
	for i, w := range []*quotaWindow{limits.Primary, limits.Secondary} {
		if w == nil || w.Used == nil || *w.Used < 0 || *w.Used > 100 || w.Reset != 0 && w.Reset <= now.Unix() {
			continue
		}
		label := []string{"세션", "주간"}[i]
		switch w.Minutes {
		case 0:
		case 10080:
			label = "주간"
		case 300:
			label = "세션"
		default:
			if w.Minutes <= 0 || w.Minutes > 525600 {
				continue
			}
			label = fmt.Sprintf("%d분", w.Minutes)
		}
		out = append(out, CodexReading{event.Timestamp.UnixMilli(), int(math.Round(100 - *w.Used)), w.Reset * 1000, label})
	}
	return out
}

// Only inspect recent rollout tails. Account changes cannot be inferred from the CLI screen.
func (c *Console) CodexUsage() []CodexReading {
	now := time.Now()
	result := []CodexReading{}
	home := codexHome()
	if home == "" {
		return result
	}
	root, err := os.OpenRoot(filepath.Join(home, "sessions"))
	if err != nil {
		return result
	}
	defer root.Close()
	type file struct {
		path string
		at   time.Time
	}
	var files []file
	for day := 0; day < 8; day++ {
		date := now.AddDate(0, 0, -day).Format("2006/01/02")
		dir, err := root.Open(date)
		if err != nil {
			continue
		}
		items, _ := dir.ReadDir(-1)
		dir.Close()
		for _, item := range items {
			if !item.Type().IsRegular() || !strings.HasPrefix(item.Name(), "rollout-") || !strings.HasSuffix(item.Name(), ".jsonl") {
				continue
			}
			path := filepath.Join(date, item.Name())
			if info, e := root.Stat(path); e == nil && info.Mode().IsRegular() && now.Sub(info.ModTime()) <= 24*time.Hour {
				files = append(files, file{path, info.ModTime()})
			}
		}
	}
	sort.Slice(files, func(i, j int) bool { return files[i].at.After(files[j].at) })
	for _, entry := range files[:min(8, len(files))] {
		if len(result) > 0 && entry.at.UnixMilli() < result[0].At {
			break
		}
		f, err := root.Open(entry.path)
		if err != nil {
			continue
		}
		stat, err := f.Stat()
		if err != nil || !stat.Mode().IsRegular() {
			f.Close()
			continue
		}
		data, err := io.ReadAll(io.NewSectionReader(f, max(0, stat.Size()-(1<<20)), 1<<20))
		f.Close()
		if err != nil {
			continue
		}
		for len(data) > 0 {
			i := bytes.LastIndexByte(data, '\n')
			line := data[i+1:]
			data = data[:max(i, 0)]
			if len(line) > 65536 || !bytes.Contains(line, []byte(`"rate_limits"`)) || !bytes.Contains(line, []byte(`"token_count"`)) {
				continue
			}
			r := readRateLine(line, now)
			if len(r) > 0 {
				if len(result) == 0 || r[0].At > result[0].At {
					result = r
				}
				break
			}
		}
	}
	return result
}
