# SpeedPrint Live

Chat-controlled printer game for TikTok LIVE. The first chat message of a viewer prints their profile picture
(as a spiral from the outside in) with their name; four small prints per page, gifts get a whole page with a
fancy frame and a stamp. Electron + Three.js, two windows: "SpeedPrint Live Game" (9:16, captured by TikTok
LIVE Studio) and "SpeedPrint Live Settings".

```
npm install
npm start          # bundle src/ and start
npm run pack       # build dist/SpeedPrintLive-win32-x64/SpeedPrintLive.exe
```

Checks: `sh tools/restart.sh` starts the program with `--remote-debugging-port=9333`; `node tools/cdp.js "<js>" shot.jpg`
takes a screenshot, `node tools/variants.js` shoots the 5 print sequences, `python tools/sheet.py` makes a contact sheet.
