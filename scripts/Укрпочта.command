#!/bin/zsh
cd -- "${0:A:h}/.." || exit 1
runtime="$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node"
if [[ ! -x "$runtime" ]]; then runtime=node; fi
"$runtime" scripts/connect-ukr-local.mjs "$@"
result=$?
if [[ -t 0 ]]; then
  read -r "?Нажмите Enter для выхода "
fi
exit "$result"
