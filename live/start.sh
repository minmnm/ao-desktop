export AO_LIVE_DIR="$1"
case "${SHELL:-/bin/bash}" in
 */bash) exec "${SHELL:-/bin/bash}" --rcfile "$1/bashrc" -i;;
 */zsh) if [ -z "${ZDOTDIR-}" ]; then export ZDOTDIR="$1"; exec "$SHELL" -i; fi;;
esac
/usr/bin/python3 -I -S "$1/launch.py" unsupported
printf 'AO: CLI link requires bash or zsh with the default configuration directory.\n' >&2
exec "$SHELL" -i
