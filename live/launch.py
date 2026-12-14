"""Per-command setup for an interactive AO tab. No transcript or config logs."""
import json
import os
import socket
import sys

root = os.path.dirname(__file__)


def status(stage):
    # Only fixed codes. Never send argv, aliases or paths.
    try:
        with socket.socket(socket.AF_UNIX, socket.SOCK_DGRAM) as conn:
            conn.settimeout(0.2)
            conn.sendto(stage.encode("ascii"), root + "/launch")
    except OSError:
        pass


def add_open_plugin():
    # A launcher can replace OPENCODE_CONFIG_CONTENT at exec time. Prefer
    # the independent discovery directory, but never replace a user's
    # profile or give OpenCode a writable directory for package installs.
    folder = root + "/opencode"
    if (not os.environ.get("OPENCODE_CONFIG_DIR")
            and os.access(folder, os.R_OK | os.X_OK)
            and not os.access(folder, os.W_OK)):
        os.environ["OPENCODE_CONFIG_DIR"] = folder
        return True
    plugin = "file://" + root + "/open.mjs"
    inline = os.environ.get("OPENCODE_CONFIG_CONTENT")
    if not os.environ.get("OPENCODE_CONFIG"):
        os.environ["OPENCODE_CONFIG"] = root + "/open.json"
    elif not inline:
        os.environ["OPENCODE_CONFIG_CONTENT"] = json.dumps({"plugin": [plugin]})
    else:
        # Both configuration sources are occupied. Append in the child
        # environment only, never persist or pass configuration via argv.
        try:
            config = json.loads(inline)
            if not isinstance(config, dict) or not isinstance(config.get("plugin", []), list):
                return False
            config.setdefault("plugin", []).append(plugin)
            encoded = json.dumps(config, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
            if len(encoded.encode()) > 130000:
                return False
            os.environ["OPENCODE_CONFIG_CONTENT"] = encoded
        except (ValueError, RecursionError):
            return False
    return True


def interactive(args):
    # Never attach a plugin to run/serve, print, RPC, or pipe invocations.
    if not os.isatty(0) or not os.isatty(1):
        return False
    i = 0
    while i < len(args):
        flag = args[i]
        if flag in ("--continue", "-c", "--fork"):
            i += 1
        elif flag.startswith(("--model=", "--agent=", "--session=", "--variant=")):
            i += 1
        elif flag in ("--model", "--agent", "-m", "-s", "--session", "--variant"):
            if i + 1 == len(args) or args[i+1].startswith("-"):
                return False
            i += 2
        elif not flag.startswith("-") and os.path.isdir(flag) and ("/" in flag or flag == "."):
            i += 1
        else:
            return False
    return True


def launch(args):
    if not interactive(args):
        status("options")
    elif not add_open_plugin():
        status("config")
    else:
        status("directory" if os.environ.get("OPENCODE_CONFIG_DIR") == root + "/opencode" else "settings")
    try:
        os.execvp("opencode", ["opencode"] + args)
    except OSError:
        status("missing")
        print("AO: opencode could not start.", file=sys.stderr)
        sys.exit(127)


if __name__ == "__main__":
    action = sys.argv[1]
    if action == "opencode":
        launch(sys.argv[2:])
    elif action in ("shell", "custom", "unsupported", "exit"):
        status(action)
