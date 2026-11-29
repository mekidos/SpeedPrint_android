#!/bin/sh
# rebuild and restart the program with the debugging port (for screenshots)
cd "$(dirname "$0")/.."
taskkill //F //IM electron.exe >/dev/null 2>&1
./node_modules/.bin/esbuild src/game.js --bundle --format=iife --outfile=game.bundle.js --log-level=warning || exit 1
(./node_modules/.bin/electron . --remote-debugging-port=9333 > "$TEMP/sp.log" 2>&1 &)
for i in 1 2 3 4 5 6 7 8 9 10; do curl -s http://127.0.0.1:9333/json >/dev/null 2>&1 && break; sleep 1; done
sleep 4
