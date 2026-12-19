#!/bin/sh
# Собирает архив для Firefox Add-ons и Chrome Web Store (один и тот же код).
set -e
cd "$(dirname "$0")"
rm -f moj-mts-balance.zip
zip -r -X moj-mts-balance.zip manifest.json *.js popup.html style.css icons _locales -x '*.DS_Store'
