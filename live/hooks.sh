# Preserve existing functions and aliases. An alias like opencode='opencode .'
# still calls the underlying function with its original arguments.
if typeset -f opencode >/dev/null 2>&1 || alias opencode >/dev/null 2>&1; then
 /usr/bin/python3 -I -S "$AO_LIVE_DIR/launch.py" custom
else
 /usr/bin/python3 -I -S "$AO_LIVE_DIR/launch.py" shell
fi
if ! typeset -f opencode >/dev/null 2>&1; then
 function opencode {
  if [ ! -t 0 ] || [ ! -t 1 ]; then
   command opencode "$@"
   return
  fi
  local _ao_result=0
  /usr/bin/python3 -I -S "$AO_LIVE_DIR/launch.py" opencode "$@" || _ao_result=$?
  if [ "$_ao_result" -ne 127 ]; then
   /usr/bin/python3 -I -S "$AO_LIVE_DIR/launch.py" exit
  fi
  return "$_ao_result"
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
