# Video Compressor Pro

A local, high-performance video compression tool with a premium Web UI, system monitoring, and database history tracking.

## Features

- **Multi-Mode Compression**: Basic, Optimal (Balanced), and Strong modes.
- **Batch Processing**: Compress multiple videos concurrently (customizable limits).
- **Web Dashboard**: Dark mode UI to manage and monitor jobs.
- **System Monitoring**: Live CPU, RAM, and GPU usage tracking.
- **Job History**: Postgres database integration to track compression stats (size reduction, time taken, etc.).
- **Smart Resume/Cancel**: Cancel buttons and robust error handling.

## Prerequisites

1.  **Node.js**: v16+ (Install from [nodejs.org](https://nodejs.org/))
2.  **PostgreSQL**: Installed and running on `localhost:5432`.
    - Create a database named `video_manager`.
    - Or update `.env` to match your existing setup.
3.  **FFmpeg**: (Optional) The project handles binaries via `ffmpeg-static`, but having it installed globally can be useful for debugging.

## Setup

1.  **Clone/Download** the repository.
2.  **Install Dependencies**:
    ```bash
    npm install
    ```
3.  **Database Configuration**:
    - Create a `.env` file in the root directory:
      ```env
      DB_HOST=localhost
      DB_PORT=5432
      DB_NAME=video_manager
      DB_USER=postgres
      DB_PASSWORD=root
      ```
    - Run the setup SQL (or let the app auto-create tables on start):
      See `database_setup.sql`.

4.  **Build the Project**:
    ```bash
    npm run build
    ```
    *(Or `npx tsc`)*

## Running the Project

### Option 1: Web UI (Recommended)
1.  Run the start script:
    ```bash
    start_server.bat
    ```
    (Or `node dist/server.js`)
2.  Open **http://localhost:3000** in your browser.
3.  Enter Source Paths (comma-separated), Destination Path, and click **Start**.

### Option 2: CLI Mode
Use the provided batch script or run directly via Node:
```bash
start_compress.bat
```
*Edit the batch file to set your preferred paths.*

## Tech Stack
- **Backend**: Node.js, Express, Socket.io, Fluent-FFmpeg
- **Frontend**: HTML5, Vanilla CSS (Glassmorphism), JavaScript
- **Database**: PostgreSQL
- **Monitoring**: Systeminformation
