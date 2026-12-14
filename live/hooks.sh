# Sourced after the user's own interactive startup. Leave custom functions,
# existing configuration values and non-interactive runs alone.
if ! alias opencode >/dev/null 2>&1 && ! typeset -f opencode >/dev/null 2>&1; then
 function opencode {
  if [ "$#" -eq 0 ] && [ -t 0 ] && [ -t 1 ] && [ -z "${OPENCODE_CONFIG_CONTENT-}" ]; then
   OPENCODE_CONFIG_CONTENT="{\"plugin\":[\"file://$AO_LIVE_DIR/open.mjs\"]}" command opencode
  elif [ "$#" -eq 0 ] && [ -t 0 ] && [ -t 1 ] && [ -z "${OPENCODE_CONFIG-}" ]; then
   OPENCODE_CONFIG="$AO_LIVE_DIR/open.json" command opencode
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
if ! alias omp >/dev/null 2>&1 && ! typeset -f omp >/dev/null 2>&1; then
 function omp {
  if [ "$#" -eq 0 ] && [ -t 0 ] && [ -t 1 ]; then
   command omp --extension "$AO_LIVE_DIR/omp.mjs"
  else
   command omp "$@"
  fi
 }
fi
if ! alias oh-my-pi >/dev/null 2>&1 && ! typeset -f oh-my-pi >/dev/null 2>&1; then
 function oh-my-pi {
  if [ "$#" -eq 0 ] && [ -t 0 ] && [ -t 1 ]; then
   command oh-my-pi --extension "$AO_LIVE_DIR/omp.mjs"
  else
   command oh-my-pi "$@"
  fi
 }
fi
if ! alias claude >/dev/null 2>&1 && ! typeset -f claude >/dev/null 2>&1; then
 function claude {
  if [ "$#" -eq 0 ] && [ -t 0 ] && [ -t 1 ]; then
   command claude --settings "$AO_LIVE_DIR/claude.json"
  else
   command claude "$@"
  fi
 }
fi
