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
	if _, e := c.openWSLAgent("term1", wsl, "opencode", "", "~/missing", ""); e == nil {
		t.Fatal("missing folder")
	}
	if _, e := c.openWSLAgent("term1", wsl, "opencode", "", "~/"+work, "/missing/opencode"); !errors.Is(e, errWSLCLI) {
		t.Fatal(e)
	}
	if _, e := c.openWSLAgent("term1", wsl, "opencode", "--help", "~/"+work, ""); e == nil {
		t.Fatal("invalid distribution")
	}
	if _, e := c.openWSLAgent("term1", wsl, "opencode", "", "~/"+work, ""); e != nil {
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
	if _, e := c.openWSLAgent("term2", wsl, "opencode", "AO-Test", filepath.Join(home, work), bin); e != nil {
		t.Fatal(e)
	}
	if c.threads["term2"].thread != "" {
		t.Fatal("crossed threads")
	}
	if c.threads["term1"].wsl.distro != "AO-Test" {
		t.Fatal("distribution not pinned")
	}
	for _, bad := range []string{"C:\\temp", "relative", "/tmp\narray", "/x\x00y", ""} {
		if _, e := resolveWSLTool(context.Background(), wsl, "opencode", "", bad, ""); e == nil {
			t.Fatal("bad path", bad)
		}
	}
	if _, e := c.AgentTurn("term1", "test", TurnOptions{Model: "bad"}); e == nil || !strings.Contains(e.Error(), "모델") {
		t.Fatal("model guard", e)
	}
}

func TestWSLPi(t *testing.T) {
	args, err := agentArgs("pi", "id1", TurnOptions{Model: "org/demo", Effort: "medium"})
	if err != nil || strings.Join(args, " ") != "--mode json --no-tools --thinking medium --session id1 --model org/demo" {
		t.Fatal(args, err)
	}
	args, err = agentArgs("pi", "", TurnOptions{Auto: true})
	if err != nil || strings.Join(args, " ") != "--mode json" {
		t.Fatal(args, err)
	}
	if _, err := resolveWSLTool(context.Background(), "missing", "bash", "", "~", ""); err == nil {
		t.Fatal("unexpected WSL command")
	}
	if _, err := resolveWSLTool(context.Background(), "missing", "pi", "", "~", "/bin/opencode"); !errors.Is(err, errWSLPi) {
		t.Fatal("unexpected path", err)
	}
	const start = `{"type":"session","id":"id1"}
{"type":"agent_start"}
{"type":"message_end","message":{"role":"system","content":"ignore"}}
{"type":"message_end","message":{"role":"user","content":[{"type":"text","text":"내 질문"}]}}
{"type":"message_update","assistantMessageEvent":{"type":"text_delta","delta":"fragment"}}
{"type":"message_end","message":{"role":"assistant","content":[{"type":"text","text":"progress"}],"stopReason":"toolUse"}}
{"type":"message_end","message":{"role":"toolResult","content":[{"type":"text","text":"private"}]}}
`
	const reply = `{"type":"message_end","message":{"role":"assistant","stopReason":"stop","content":[{"type":"thinking","thinking":"hidden"},{"type":"text","text":"한글 답변"},{"type":"text","text":"다음 문단"}]}}`
	const end = `{"type":"agent_end","messages":[{"role":"assistant","content":[{"type":"text","text":"duplicate"}]}]}`
	answer, id, err := parseReply(strings.NewReader(start+reply+end), "pi")
	if err != nil || id != "id1" || answer != "한글 답변\n\n다음 문단" {
		t.Fatal(answer, id, err)
	}
	for _, input := range []string{start + reply, start + end, reply + end, start + strings.Replace(reply, "stop\"", "error\"", 1) + end, start + reply + `{"type":"session","id":"id2"}` + end} {
		if _, _, err := parseReply(strings.NewReader(input), "pi"); err == nil {
			t.Fatal("accepted incomplete or mixed response")
		}
	}
}

func TestWSLAgentPreamble(t *testing.T) {
	const data = `{"type":"session","id":"turn1"}
{"type":"message_end","message":{"role":"assistant","stopReason":"stop","content":[{"type":"text","text":"결과"}]}}
{"type":"agent_end"}`
	for _, pre := range []string{"", "\ufeff", "wsl: notice\r\nCLI notice\n\n  "} {
		r, e := wslEvents(strings.NewReader(pre + data))
		if e != nil {
			t.Fatal(e)
		}
		text, id, e := parseReply(r, "pi")
		if e != nil || text != "결과" || id != "turn1" {
			t.Fatal(text, id, e)
		}
	}
	if _, e := wslEvents(strings.NewReader("private banner\n")); e == nil || strings.Contains(e.Error(), "private") {
		t.Fatal("unmasked preamble")
	}
	if runtime.GOOS == "windows" {
		return
	}
	dir, e := filepath.EvalSymlinks(t.TempDir())
	if e != nil {
		t.Fatal(e)
	}
	t.Setenv("HOME", dir)
	shim := filepath.Join(dir, "wsl")
	if e := os.WriteFile(shim, []byte(strings.Replace(fakeWSL, "set -eu", "set -eu\necho 'wsl: startup notice'", 1)), 0700); e != nil {
		t.Fatal(e)
	}
	for _, tool := range []string{"pi", "opencode"} {
		exe := filepath.Join(dir, tool)
		args, flag := "--help", "--mode"
		if tool == "opencode" {
			args = "run --help"
			flag = "--format"
		}
		script := "#!/bin/sh\n[ \"$*\" = '" + args + "' ] || exit 10\necho 'private " + flag + " json --session' >&2\n"
		if e := os.WriteFile(exe, []byte(script), 0700); e != nil {
			t.Fatal(e)
		}
		result, e := checkWSLTool(shim, tool, "", "~", exe)
		if e != nil || !strings.Contains(result, "JSON") || strings.Contains(result, "private") {
			t.Fatal(result, e)
		}
	}
}
