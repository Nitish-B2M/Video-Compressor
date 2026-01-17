@echo off
echo Starting Video Compressor Web UI...
echo Open http://localhost:3000 in your browser.
call npx tsc
node dist/server.js
pause
