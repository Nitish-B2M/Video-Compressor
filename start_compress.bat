@echo off
:: Video Compressor Launcher

:: Configuration
:: Set your source folders here (separated by spaces)
set SOURCE_PATHS="D:\2026_learning\video_compressor\test_data"

:: Set your destination folder here
set DEST_PATH="D:\2026_learning\video_compressor\output_videos"

:: Set compression mode (basic, optimal, strong)
set MODE=optimal

:: Set concurrency (max videos at once)
set CONCURRENCY=5

:: Run the compressor
echo Starting Video Compressor...
echo Source: %SOURCE_PATHS%
echo Destination: %DEST_PATH%
echo Mode: %MODE%

:: Ensure the project is built
call npx tsc

:: Execute
node dist/index.js --roots %SOURCE_PATHS% --dest %DEST_PATH% --mode %MODE% --concurrency %CONCURRENCY%

pause
