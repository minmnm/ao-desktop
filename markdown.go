package main

import (
	"crypto/rand"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"maps"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"unicode"
	"unicode/utf8"

	"golang.org/x/text/unicode/norm"
)

// The UI sends v1 with inline text. Only the native disk format uses v2:
// a small index and one plain UTF-8 Markdown document per note.
type noteIndex struct {
	Version    int             `json:"version"`
	Active     int             `json:"active"`
	Quotas     json.RawMessage `json:"quotas"`
	CodexQuota json.RawMessage `json:"codexQuota,omitempty"`
	Projects   []struct {
		Name         string          `json:"name"`
		QuickVersion int             `json:"quickVersion"`
		Links        json.RawMessage `json:"links"`
		Tasks        json.RawMessage `json:"tasks"`
		Folder       int             `json:"folder"`
		Index        int             `json:"index"`
		Folders      []struct {
			Name  string         `json:"name"`
			Notes []markdownNote `json:"notes"`
		} `json:"folders"`
	} `json:"projects"`
}
type markdownNote struct {
	Title string  `json:"title"`
	Value *string `json:"value,omitempty"`
	File  string  `json:"file,omitempty"`
}

// Treat names as labels, never paths. Match Windows name rules on every OS.
type usedNames map[string]int

func (u usedNames) take(label, fallback string) string {
	label = strings.Map(func(r rune) rune {
		if unicode.IsControl(r) || unicode.Is(unicode.Cf, r) || strings.ContainsRune("/\\:*?\"<>|", r) {
			return '_'
		}
		return r
	}, norm.NFC.String(label))
	runes := []rune(strings.Trim(label, " ."))
	if len(runes) > 44 {
		runes = runes[:44]
	}
	base := strings.TrimRight(string(runes), " .")
	if base == "" {
		base = fallback
	}
	stem, _, _ := strings.Cut(base, ".")
	switch strings.ToUpper(strings.TrimSpace(stem)) {
	case "CON", "NUL", "PRN", "AUX", "CONIN$", "CONOUT$":
		base = "_" + base
	default:
		up := []rune(strings.ToUpper(strings.TrimSpace(stem)))
		if len(up) == 4 && (string(up[:3]) == "COM" || string(up[:3]) == "LPT") && strings.ContainsRune("0123456789¹²³", up[3]) {
			base = "_" + base
		}
	}
	key := strings.ToUpper(base)
	n := u[key] + 1
	name := base
	if n > 1 {
		for {
			name = fmt.Sprintf("%s (%d)", base, n)
			if u[strings.ToUpper(name)] == 0 {
				break
			}
			n++
		}
	}
	u[strings.ToUpper(name)] = 1
	u[key] = n
	return name
}

var errNoteData = errors.New("메모 형식이나 크기를 확인하세요")
var errNoteConflict = errors.New("AO_NOTE_CONFLICT")

func (b *noteIndex) each(visit func(*markdownNote, string) error) error {
	if len(b.Projects) == 0 || b.Active < 0 || b.Active >= len(b.Projects) {
		return errNoteData
	}
	projects := usedNames{}
	for _, p := range b.Projects {
		if p.Folder < 0 || p.Folder >= len(p.Folders) || p.Index < 0 || p.Index >= len(p.Folders[p.Folder].Notes) {
			return errNoteData
		}
		project := projects.take(p.Name, "프로젝트")
		folders := usedNames{}
		for _, f := range p.Folders {
			if len(f.Notes) == 0 {
				return errNoteData
			}
			folder := folders.take(f.Name, "일반")
			notes := usedNames{}
			for i := range f.Notes {
				note := &f.Notes[i]
				label := strings.TrimSpace(note.Title)
				if strings.HasSuffix(strings.ToLower(label), ".md") {
					label = label[:len(label)-3]
				}
				path := filepath.Join("Notes", project, folder, notes.take(label, "제목 없음")+".md")
				if err := visit(note, path); err != nil {
					return err
				}
			}
		}
	}
	return nil
}

// Keep only the documents loaded by this instance. Never scan/import/delete
// unrelated files in Notes. Unchanged notes require no file I/O on autosave.
type notebookStore struct {
	mu     sync.Mutex
	loaded bool
	index  string
	docs   map[string]string
}

func (s *notebookStore) load(path string) (string, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.loaded = false
	raw, err := loadBook(path)
	if err != nil {
		return "", err
	}
	var b noteIndex
	if raw != "" && json.Unmarshal([]byte(raw), &b) != nil {
		return "", errNoteData
	}
	result := raw
	docs := map[string]string{}
	if b.Version == 2 {
		root, err := os.OpenRoot(filepath.Dir(path))
		if err != nil {
			return "", err
		}
		defer root.Close()
		remaining := bookLimit
		err = b.each(func(note *markdownNote, name string) error {
			if note.File != filepath.ToSlash(name) || note.Value != nil {
				return errNoteData
			}
			value, err := readMarkdown(root, name, remaining)
			if err != nil {
				return err
			}
			remaining -= len(value)
			docs[name] = value
			note.Value = &value
			note.File = ""
			return nil
		})
		if err != nil {
			return "", err
		}
		data, err := json.Marshal(b)
		if err != nil {
			return "", err
		}
		result = string(data)
	} else if raw != "" && b.Version != 1 {
		return "", errNoteData
	}
	s.loaded, s.index, s.docs = true, raw, docs
	return result, nil
}

// Exclude links at each level, including links to another project inside the root.
func noteDir(root *os.Root, name string, create bool) error {
	dir := ""
	for _, part := range strings.Split(filepath.Dir(name), string(filepath.Separator)) {
		dir = filepath.Join(dir, part)
		info, err := root.Lstat(dir)
		if create && errors.Is(err, os.ErrNotExist) {
			if err = root.Mkdir(dir, 0700); err != nil {
				return err
			}
			continue
		}
		if err != nil {
			return err
		}
		if !info.IsDir() {
			return errNoteData
		}
	}
	return nil
}

func readMarkdown(root *os.Root, name string, limit int) (string, error) {
	if err := noteDir(root, name, false); err != nil {
		return "", err
	}
	info, err := root.Lstat(name)
	if err != nil {
		return "", err
	}
	if !info.Mode().IsRegular() || info.Size() > int64(limit) {
		return "", errNoteData
	}
	f, err := root.Open(name)
	if err != nil {
		return "", err
	}
	defer f.Close()
	data, err := io.ReadAll(io.LimitReader(f, int64(limit)+1))
	if err != nil {
		return "", err
	}
	if len(data) > limit || !utf8.Valid(data) {
		return "", errNoteData
	}
	return string(data), nil
}

func writeMarkdown(root *os.Root, name, body string, replace bool) error {
	if err := noteDir(root, name, true); err != nil {
		return err
	}
	tmp := filepath.Join(filepath.Dir(name), ".ao-"+rand.Text())
	f, err := root.OpenFile(tmp, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if err != nil {
		return err
	}
	defer root.Remove(tmp)
	_, err = f.WriteString(body)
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
	if !replace {
		// Publish a completed file without clobbering an unrelated name.
		if err = root.Link(tmp, name); errors.Is(err, os.ErrExist) {
			return errNoteConflict
		}
		return err
	}
	return root.Rename(tmp, name)
}

// A case-only rename may still address the exact same file on Windows and
// macOS. Never remove it as a stale path after saving its new spelling.
func matchNoteNames(root *os.Root, old, next map[string]string) map[string]string {
	var removed map[string]string
	for name := range old {
		if _, ok := next[name]; !ok {
			if removed == nil {
				removed = make(map[string]string)
			}
			removed[strings.ToUpper(name)] = name
		}
	}
	if len(removed) == 0 {
		return old
	}
	prior := maps.Clone(old)
	for name := range next {
		prev, ok := removed[strings.ToUpper(name)]
		if !ok {
			continue
		}
		a, e1 := root.Lstat(prev)
		b, e2 := root.Lstat(name)
		if e1 == nil && e2 == nil && os.SameFile(a, b) && noteDir(root, name, false) == nil {
			prior[name] = old[prev]
			delete(prior, prev)
		}
	}
	return prior
}

func (s *notebookStore) save(path, raw string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if !s.loaded {
		return errNoteData
	}
	if len(raw) > bookLimit {
		return errNoteData
	}
	next := map[string]string{}
	index := ""
	if raw != "" {
		var b noteIndex
		if json.Unmarshal([]byte(raw), &b) != nil || b.Version != 1 {
			return errNoteData
		}
		if err := b.each(func(note *markdownNote, name string) error {
			if note.Value == nil || note.File != "" {
				return errNoteData
			}
			next[name] = *note.Value
			note.Value = nil
			note.File = filepath.ToSlash(name)
			return nil
		}); err != nil {
			return err
		}
		b.Version = 2
		data, err := json.Marshal(b)
		if err != nil || len(data) > bookLimit {
			return errNoteData
		}
		index = string(data)
	}
	prior, err := loadBook(path)
	if err != nil {
		return err
	}
	if prior != s.index {
		return errNoteConflict
	}
	if err = os.MkdirAll(filepath.Dir(path), 0700); err != nil {
		return err
	}
	root, err := os.OpenRoot(filepath.Dir(path))
	if err != nil {
		return err
	}
	defer root.Close()
	previous := matchNoteNames(root, s.docs, next)
	// Verify changed/deleted originals before doing any work. Keep the old
	// in-memory snapshot until the final index commit succeeds.
	for name, old := range previous {
		if val, ok := next[name]; ok && val == old {
			continue
		}
		actual, err := readMarkdown(root, name, bookLimit)
		if err != nil || actual != old {
			return errNoteConflict
		}
	}
	var touched []string
	rollback := func(cause error) error {
		for i := len(touched) - 1; i >= 0; i-- {
			name := touched[i]
			old, existed := previous[name]
			val, exists := next[name]
			if exists {
				content, err := readMarkdown(root, name, bookLimit)
				if err != nil || content != val {
					continue
				}
			}
			if existed {
				cause = errors.Join(cause, writeMarkdown(root, name, old, exists))
			} else {
				cause = errors.Join(cause, root.Remove(name))
			}
		}
		return cause
	}
	for name, val := range next {
		old, exists := previous[name]
		if exists && val == old {
			continue
		}
		if err := writeMarkdown(root, name, val, exists); err != nil {
			return rollback(err)
		}
		touched = append(touched, name)
	}
	for name := range previous {
		if _, ok := next[name]; ok {
			continue
		}
		if err := root.Remove(name); err != nil {
			return rollback(err)
		}
		touched = append(touched, name)
	}
	if index != s.index {
		if err := saveBook(path, index); err != nil {
			return rollback(err)
		}
	}
	s.docs, s.index = next, index
	return nil
}
