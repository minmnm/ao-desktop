package main

import (
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
)

const legacyNotes = `{"version":1,"active":0,"quotas":[null,5,17],"codexQuota":46,"projects":[{"name":"AO","quickVersion":2,"links":[{"mode":"app","target":"k9s","label":"K9s"}],"tasks":[{"text":"작업","state":1,"children":[]}],"folder":0,"index":0,"folders":[{"name":"운영","notes":[{"title":"회의","value":"# 메모\n\n- [ ] 확인  \n**테스트** <x> 🗂️\n"},{"title":"회의","value":"두 번째"},{"title":"","value":""}]}]}]}`

func checkNoteFile(t *testing.T, path, want string) {
	t.Helper()
	b, err := os.ReadFile(path)
	if err != nil || string(b) != want {
		t.Fatalf("%s: %v, %q", path, err, b)
	}
}

func TestMarkdownStorage(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "notebook.json")
	if err := saveBook(path, legacyNotes); err != nil {
		t.Fatal(err)
	}
	var s notebookStore
	raw, err := s.load(path)
	if err != nil || raw != legacyNotes {
		t.Fatal(err)
	}
	if err = s.save(path, raw); err != nil {
		t.Fatal(err)
	}
	index, err := loadBook(path)
	if err != nil || strings.Contains(index, "테스트") || strings.Contains(index, "\"value\"") || !strings.Contains(index, "Notes/AO/운영/회의.md") {
		t.Fatal(err, index)
	}
	folder := filepath.Join(dir, "Notes", "AO", "운영")
	md := filepath.Join(folder, "회의.md")
	checkNoteFile(t, md, "# 메모\n\n- [ ] 확인  \n**테스트** <x> 🗂️\n")
	checkNoteFile(t, filepath.Join(folder, "회의 (2).md"), "두 번째")
	checkNoteFile(t, filepath.Join(folder, "제목 없음.md"), "")
	if runtime.GOOS != "windows" {
		info, err := os.Stat(md)
		if err != nil || info.Mode().Perm() != 0600 {
			t.Fatal("permissions")
		}
	}
	hydrated, err := s.load(path)
	if err != nil {
		t.Fatal(err)
	}
	var b noteIndex
	if err = json.Unmarshal([]byte(hydrated), &b); err != nil {
		t.Fatal(err)
	}
	if b.Version != 2 || string(b.Projects[0].Tasks) != "[{\"text\":\"작업\",\"state\":1,\"children\":[]}]" || !strings.Contains(string(b.Projects[0].Links), "K9s") || string(b.CodexQuota) != "46" {
		t.Fatal(hydrated)
	}
	if err = os.WriteFile(md, []byte("# 외부 편집\r\n"), 0600); err != nil {
		t.Fatal(err)
	}
	for _, data := range []string{strings.Replace(raw, "메모", "변경", 1), strings.Replace(raw, "운영", "개발", 1), ""} {
		if !errors.Is(s.save(path, data), errNoteConflict) {
			t.Fatal("external edit lost")
		}
		checkNoteFile(t, md, "# 외부 편집\r\n")
		checkNoteFile(t, path, index)
	}
	if err = s.save(path, strings.Replace(raw, "작업", "진행", 1)); err != nil {
		t.Fatal(err)
	}
	checkNoteFile(t, md, "# 외부 편집\r\n")
	hydrated, err = s.load(path)
	if err != nil || !strings.Contains(hydrated, "외부 편집") || !strings.Contains(hydrated, "진행") {
		t.Fatal(err, hydrated)
	}
	raw = strings.Replace(hydrated, "\"version\":2", "\"version\":1", 1)
	raw = strings.Replace(raw, "외부 편집", "최종", 1)
	if err = s.save(path, raw); err != nil {
		t.Fatal(err)
	}
	checkNoteFile(t, md, "# 최종\r\n")
	raw = strings.Replace(strings.Replace(raw, "운영", "개발", 1), "회의", "기록", 1)
	if err = s.save(path, raw); err != nil {
		t.Fatal(err)
	}
	checkNoteFile(t, filepath.Join(dir, "Notes", "AO", "개발", "기록.md"), "# 최종\r\n")
	if _, err = os.Stat(md); !errors.Is(err, os.ErrNotExist) {
		t.Fatal("old file left")
	}
	private := filepath.Join(folder, "직접 만든 파일.md")
	if err = os.MkdirAll(folder, 0700); err != nil {
		t.Fatal(err)
	}
	if err = os.WriteFile(private, []byte("private"), 0600); err != nil {
		t.Fatal(err)
	}
	if err = s.save(path, ""); err != nil {
		t.Fatal(err)
	}
	checkNoteFile(t, private, "private")
	for _, p := range []string{path, filepath.Join(dir, "Notes", "AO", "개발", "기록.md")} {
		if _, err = os.Stat(p); !errors.Is(err, os.ErrNotExist) {
			t.Fatal("managed file left", p)
		}
	}
}

func TestMarkdownGuards(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "notebook.json")
	var s notebookStore
	if _, err := s.load(path); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(filepath.Join(dir, "Notes")); !errors.Is(err, os.ErrNotExist) {
		t.Fatal("temporary mode created directory")
	}
	if err := saveBook(path, legacyNotes); err != nil {
		t.Fatal(err)
	}
	if !errors.Is(s.save(path, legacyNotes), errNoteConflict) {
		t.Fatal("other notebook must be protected")
	}
	if _, err := s.load(path); err != nil {
		t.Fatal(err)
	}
	folder := filepath.Join(dir, "Notes", "AO", "운영")
	if err := os.MkdirAll(folder, 0700); err != nil {
		t.Fatal(err)
	}
	collision := filepath.Join(folder, "회의.md")
	if err := os.WriteFile(collision, []byte("keep"), 0600); err != nil {
		t.Fatal(err)
	}
	if !errors.Is(s.save(path, legacyNotes), errNoteConflict) {
		t.Fatal("collision")
	}
	checkNoteFile(t, path, legacyNotes)
	checkNoteFile(t, collision, "keep")
	if files, _ := os.ReadDir(folder); len(files) != 1 {
		t.Fatal("rollback failed", files)
	}
	if err := os.Remove(collision); err != nil {
		t.Fatal(err)
	}
	if err := s.save(path, legacyNotes); err != nil {
		t.Fatal(err)
	}
	if err := os.Remove(collision); err != nil {
		t.Fatal(err)
	}
	if _, err := s.load(path); err == nil {
		t.Fatal("missing note")
	}
	if err := s.save(path, ""); err == nil {
		t.Fatal("invalid load may not clear files")
	}
	if runtime.GOOS != "windows" {
		other := filepath.Join(t.TempDir(), "file")
		if err := os.WriteFile(other, []byte("protected"), 0600); err != nil {
			t.Fatal(err)
		}
		if err := os.Symlink(other, collision); err != nil {
			t.Fatal(err)
		}
		if _, err := s.load(path); err == nil {
			t.Fatal("symlink followed")
		}
		checkNoteFile(t, other, "protected")
	}
}

func TestMarkdownNames(t *testing.T) {
	names := usedNames{}
	for _, v := range []string{"..", "../test", "a:b", "NUL", "LPT1.txt", "COM¹", "CON .md", "상태?", "상태*", "Title", "TITLE", "title (2)", "..\\..\\file"} {
		n := names.take(v, "제목 없음")
		if filepath.Base(n) != n || !filepath.IsLocal(n) || strings.ContainsAny(n, "\\/:*?<>|") || n == "." || strings.HasSuffix(n, ".") {
			t.Fatal(n)
		}
	}
	if len(names) != 13 {
		t.Fatal(names)
	}
}

func TestMarkdownRenameCaseAndExtension(t *testing.T) {
	path := filepath.Join(t.TempDir(), "notebook.json")
	var s notebookStore
	if _, err := s.load(path); err != nil {
		t.Fatal(err)
	}
	for _, title := range []string{"report", "Report.md", "Report.MD"} {
		if err := s.save(path, strings.Replace(legacyNotes, "회의", title, 1)); err != nil {
			t.Fatal(err)
		}
		raw, err := s.load(path)
		if err != nil || !strings.Contains(raw, "테스트") {
			t.Fatal(err)
		}
	}
	checkNoteFile(t, filepath.Join(filepath.Dir(path), "Notes", "AO", "운영", "Report.md"), "# 메모\n\n- [ ] 확인  \n**테스트** <x> 🗂️\n")
}
