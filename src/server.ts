import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import path from 'path';
import { initDB, closeDB } from './db';
import { runCompression, coreEvents, cancelAll } from './core';
import { scanForVideos } from './scanner';
import { CompressionMode } from './compressor';
import { getSystemStats } from './monitoring';
import { Pool } from 'pg';
import dotenv from 'dotenv';
import open from 'open';

dotenv.config();

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
    cors: { origin: '*' }
});

const PORT = 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));

// DB Pool for direct queries (history)
const pool = new Pool({
    host: process.env.DB_HOST,
    port: parseInt(process.env.DB_PORT || '5432'),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
});

// Initialize DB on startup
initDB().catch(console.error);

// Socket.io integration
io.on('connection', (socket) => {
    // console.log('Client connected'); 
    // Don't log every connect to keep noise down
});

// Broadcast system stats
setInterval(async () => {
    const stats = await getSystemStats();
    if (stats) io.emit('system_stats', stats);
}, 2000);

// Forward core events to socket
coreEvents.on('scan_complete', (count) => io.emit('log', `Found ${count} videos`));
coreEvents.on('file_start', (data) => io.emit('file_start', data));
coreEvents.on('file_complete', (data) => io.emit('file_complete', data));
coreEvents.on('file_error', (data) => io.emit('file_error', data));
coreEvents.on('all_complete', () => io.emit('all_complete'));

// Batch Progress
coreEvents.on('batch_progress', (data) => io.emit('batch_progress', data));


// API Routes
app.post('/api/scan', async (req, res) => {
    try {
        const { roots } = req.body;
        const files = await scanForVideos(roots);
        res.json({ count: files.length, files: files.slice(0, 50) }); // Limit preview to 50
    } catch (err) {
        res.status(500).json({ error: String(err) });
    }
});

app.post('/api/start', async (req, res) => {
    const { roots, dest, mode, concurrency } = req.body;

    // Validate inputs
    if (!roots || !dest) return res.status(400).json({ error: 'Missing roots or dest' });

    // Run in background (don't await completion for the response)
    runCompression({
        roots,
        destination: dest,
        mode: mode || 'optimal',
        concurrency: concurrency || 5
    }).catch(console.error);

    res.json({ message: 'Compression started' });
});

app.post('/api/cancel', (req, res) => {
    cancelAll();
    res.json({ message: 'Cancellation requested' });
});

app.post('/api/open-folder', async (req, res) => {
    const { path: folderPath } = req.body;
    if (!folderPath) return res.status(400).json({ error: 'Path required' });

    try {
        await open(folderPath);
        res.json({ message: 'Opened' });
    } catch (err) {
        res.status(500).json({ error: String(err) });
    }
});

app.get('/api/history', async (req, res) => {
    try {
        const page = parseInt(req.query.page as string) || 1;
        const limit = parseInt(req.query.limit as string) || 10;
        const offset = (page - 1) * limit;

        const countRes = await pool.query('SELECT COUNT(*) FROM videos');
        const total = parseInt(countRes.rows[0].count);

        const result = await pool.query('SELECT * FROM videos ORDER BY id DESC LIMIT $1 OFFSET $2', [limit, offset]);

        res.json({
            data: result.rows,
            pagination: {
                total,
                page,
                limit,
                pages: Math.ceil(total / limit)
            }
        });
    } catch (err) {
        res.status(500).json({ error: String(err) });
    }
});

httpServer.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});
