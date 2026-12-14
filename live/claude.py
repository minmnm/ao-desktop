# Claude hook. Never return instructions to the CLI. Forward just the
# submitted prompt or the last response, never a transcript path or tool data.
import json
import os
import socket
import sys

def report():
    data = json.loads(sys.stdin.buffer.read(4 << 20))
    event = data["hook_event_name"]
    session = data["session_id"]
    if not session or data.get("agent_id"):
        return
    text = ""
    if event == "UserPromptSubmit":
        text = data.get("prompt", "")
    elif event == "Stop":
        text = data.get("last_assistant_message", "")
    payload = json.dumps([event, session, text], ensure_ascii=False).encode()
    if len(payload) > 768 * 1024:
        return
    with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as conn:
        conn.settimeout(0.7)
        conn.connect(os.path.join(os.path.dirname(__file__), "claude-events"))
        conn.sendall(payload)

try:
    report()
except (OSError, ValueError, TypeError, KeyError):
    pass
