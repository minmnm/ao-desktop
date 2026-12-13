package main

import (
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
)

func TestSaveBook(t *testing.T) {
	path := filepath.Join(t.TempDir(), "test", "notebook.json")
	check := func(want string) {
		t.Helper()
		data, err := loadBook(path)
		if err != nil || data != want {
			t.Fatal(err, "mismatch")
		}
	}
	check("")
	for _, v := range []string{`{"notes":["메모"]}`, `{"notes":["변경"]}`} {
		if err := saveBook(path, v); err != nil {
			t.Fatal(err)
		}
		check(v)
		if runtime.GOOS != "windows" {
			if info, err := os.Stat(path); err != nil || info.Mode().Perm() != 0600 {
				t.Fatal("permissions")
			}
		}
		for _, bad := range []string{"invalid", strings.Repeat(" ", bookLimit) + "{}"} {
			if saveBook(path, bad) == nil {
				t.Fatal("expected failure")
			}
			check(v)
		}
	}
	if err := saveBook(path, ""); err != nil {
		t.Fatal(err)
	}
	check("")
}
