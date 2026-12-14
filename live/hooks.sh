# Sourced after the user's own interactive startup. Leave custom functions,
# existing inline configuration, non-interactive and nested runs alone.
if ! alias opencode >/dev/null 2>&1 && ! typeset -f opencode >/dev/null 2>&1; then
 function opencode {
  if [ "$#" -eq 0 ] && [ -t 0 ] && [ -t 1 ] && [ -z "${OPENCODE_CONFIG_CONTENT-}" ]; then
   OPENCODE_CONFIG_CONTENT="{\"plugin\":[\"file://$AO_LIVE_DIR/open.mjs\"]}" command opencode
  else
   command opencode "$@"
  fi
 }
fi
if ! alias pi >/dev/null 2>&1 && ! typeset -f pi >/dev/null 2>&1; then
 function pi {
  if [ "$#" -eq 0 ] && [ -t 0 ] && [ -t 1 ]; then
   command pi -e "$AO_LIVE_DIR/pi.mjs"
  else
   command pi "$@"
  fi
 }
fi
