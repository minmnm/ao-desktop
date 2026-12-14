package main

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
)

// Exercise the actual Linux probe, quoting and stdin path with a local sh.
// Windows process creation and WSL themselves are not available in this test.
const fakeWSL = `#!/bin/sh
set -eu
export WSL_DISTRO_NAME=AO-Test
if [ "$1" = "--distribution" ]; then
 [ "$2" = "$WSL_DISTRO_NAME" ] || exit 5
 shift 2
fi
[ "$1" = "--cd" ] && [ "$3" = "--exec" ] || exit 6
if [ "$2" = "~" ]; then cd "$HOME"; else cd "$2"; fi
shift 3
exec "$@"
`

func TestWSLOpenCode(t *testing.T) {
	if runtime.GOOS == "windows" {
		t.Skip("requires POSIX shell")
	}
	home, e := filepath.EvalSymlinks(t.TempDir())
	if e != nil {
		t.Fatal(e)
	}
	t.Setenv("HOME", home)
	wsl := filepath.Join(home, "wsl")
	work := "프로젝트 'local' $work"
	bin := filepath.Join(home, ".opencode/bin/opencode")
	for _, dir := range []string{filepath.Dir(bin), filepath.Join(home, work)} {
		if e := os.MkdirAll(dir, 0700); e != nil {
			t.Fatal(e)
		}
	}
	stub := `#!/bin/sh
set -eu
[ "$PWD" = "$TEST_DIR" ] || exit 1
[ "$OPENCODE_DISABLE_SHARE$OPENCODE_DISABLE_AUTOUPDATE$OPENCODE_DISABLE_MODELS_FETCH" = "111" ] || exit 2
IFS= read -r msg
case "$msg:$*" in
 "첫 질문:run --format json --agent plan --model internal/demo") ;;
 "다음 질문:run --format json --agent plan --session ses_AO --model internal/demo") ;;
 *) exit 3;;
esac
echo '{"type":"reasoning","sessionID":"ses_AO","part":{"type":"reasoning","text":"hidden"}}'
echo '{"type":"text","sessionID":"ses_AO","part":{"type":"text","text":"응답 확인"}}'
echo '{"type":"step_finish","sessionID":"ses_AO","part":{"reason":"stop"}}'
`
	t.Setenv("TEST_DIR", filepath.Join(home, work))
	for f, data := range map[string]string{wsl: fakeWSL, bin: stub} {
		if e := os.WriteFile(f, []byte(data), 0700); e != nil {
			t.Fatal(e)
		}
	}
	c := newConsole()
	defer c.shutdown()
	if _, e := c.openWSLAgent("term1", wsl, "", "~/missing", ""); e == nil {
		t.Fatal("missing folder")
	}
	if _, e := c.openWSLAgent("term1", wsl, "", "~/"+work, "/missing/opencode"); !errors.Is(e, errWSLCLI) {
		t.Fatal(e)
	}
	if _, e := c.openWSLAgent("term1", wsl, "--help", "~/"+work, ""); e == nil {
		t.Fatal("invalid distribution")
	}
	if _, e := c.openWSLAgent("term1", wsl, "", "~/"+work, ""); e != nil {
		t.Fatal(e)
	}
	for _, q := range []string{"첫 질문", "다음 질문"} {
		text, e := c.AgentTurn("term1", q, TurnOptions{Model: "internal/demo"})
		if e != nil || text != "응답 확인" {
			t.Fatal(text, e)
		}
	}
	if _, e := c.AgentImage("term1", "demo.png"); e == nil {
		t.Fatal("unexpected local file access")
	}
	if _, e := c.openWSLAgent("term2", wsl, "AO-Test", filepath.Join(home, work), bin); e != nil {
		t.Fatal(e)
	}
	if c.threads["term2"].thread != "" {
		t.Fatal("crossed threads")
	}
	if c.threads["term1"].wsl.distro != "AO-Test" {
		t.Fatal("distribution not pinned")
	}
	for _, bad := range []string{"C:\\temp", "relative", "/tmp\narray", "/x\x00y", ""} {
		if _, e := resolveOpenCode(context.Background(), wsl, "", bad, ""); e == nil {
			t.Fatal("bad path", bad)
		}
	}
	if _, e := c.AgentTurn("term1", "test", TurnOptions{Model: "bad"}); e == nil || !strings.Contains(e.Error(), "모델") {
		t.Fatal("model guard", e)
	}
}
