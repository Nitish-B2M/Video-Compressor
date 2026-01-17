import pLimit from 'p-limit';
import path from 'path';
import fs from 'fs';
import { scanForVideos } from './scanner';
import { compressVideo, CompressionMode } from './compressor';
import { createVideoRecord, updateVideoRecord, updateVideoStatus } from './db';
import { EventEmitter } from 'events';
import ffmpeg from 'fluent-ffmpeg';

export const coreEvents = new EventEmitter();
const activeCommands = new Map<string, ffmpeg.FfmpegCommand>();
let isCancelled = false;

interface RunOptions {
    roots: string[];
    destination: string;
    mode: CompressionMode;
    concurrency: number;
}

export function cancelAll() {
    isCancelled = true;
    for (const [title, command] of activeCommands) {
        try {
            command.kill('SIGKILL');
            console.log(`Killed process for ${title}`);
        } catch (e) {
            console.error(`Error killing process for ${title}`, e);
        }
    }
    activeCommands.clear();
    coreEvents.emit('cancelled');
}

export async function runCompression({ roots, destination, mode, concurrency }: RunOptions) {
    isCancelled = false;
    console.log(`Scanning for videos in: ${roots.join(', ')}`);
    const files = await scanForVideos(roots);
    console.log(`Found ${files.length} videos.`);
    console.log(`Found ${files.length} videos.`);
    coreEvents.emit('scan_complete', files.length);

    let completedCount = 0;
    const totalCount = files.length;


    if (files.length === 0) {
        console.log('No video files found.');
        return;
    }

    const limit = pLimit(concurrency);

    const tasks = files.map((file) => {
        return limit(async () => {
            if (isCancelled) return;

            // Determine relative path structure
            // Find which root this file belongs to (longest matching prefix wins)
            const matchedRoot = roots
                .map(r => path.resolve(r))
                .sort((a, b) => b.length - a.length) // Longest first
                .find(r => path.resolve(file).startsWith(r));

            let relativePath = path.basename(file);
            if (matchedRoot) {
                relativePath = path.relative(matchedRoot, file);
            }

            const outputPath = path.join(destination, relativePath);
            const title = path.basename(file);
            const format = path.extname(file).replace('.', '');

            console.log(`Starting: ${title} -> ${mode}`);
            coreEvents.emit('file_start', { title, mode });

            // Create pending record
            let recordId: number | null = null;
            try {
                recordId = await createVideoRecord({
                    title,
                    source_path: file,
                    destination_path: outputPath,
                    initial_size: fs.statSync(file).size, // Initial read
                    status: 'processing',
                    compressor_type: mode,
                    format_type: format
                });
            } catch (dbErr) {
                console.error(`DB Error creating record for ${title}:`, dbErr);
            }

            const startTime = Date.now();

            try {
                if (isCancelled) {
                    if (recordId) await updateVideoStatus(recordId, 'cancelled');
                    return;
                }

                const stats = await compressVideo({
                    inputPath: file,
                    outputPath,
                    mode,
                    onStart: (cmd) => {
                        activeCommands.set(title, cmd);
                    }
                });

                activeCommands.delete(title);

                const durationMs = Date.now() - startTime;
                const seconds = Math.floor(durationMs / 1000);
                const m = Math.floor(seconds / 60);
                const s = seconds % 60;
                let durationFormatted = `${s}s`;
                if (m > 0) {
                    durationFormatted = `${m}m` + (s > 0 ? ` ${s}s` : '');
                }

                console.log(`Completed: ${title} in ${durationFormatted}`);
                completedCount++;
                coreEvents.emit('batch_progress', { completed: completedCount, total: totalCount });
                coreEvents.emit('file_complete', { title, duration: durationFormatted, stats });

                if (recordId) {
                    await updateVideoRecord(recordId, {
                        final_size: stats.finalSize,
                        reduce_size: stats.initialSize - stats.finalSize,
                        time_taken: durationFormatted,
                        status: 'completed'
                    });
                }

            } catch (err) {
                activeCommands.delete(title);
                // If explicitly cancelled, don't log as failure if we handled it? 
                // Using .kill() usually throws an error in fluent-ffmpeg
                if (isCancelled) {
                    console.log(`Cancelled: ${title}`);
                    if (recordId) await updateVideoStatus(recordId, 'cancelled');
                } else {
                    console.error(`Failed: ${title}`);
                    coreEvents.emit('file_error', { title, error: String(err) });
                    if (recordId) {
                        await updateVideoStatus(recordId, 'failed');
                    }
                }
            }
        });
    });

    await Promise.all(tasks);
    console.log('All compression tasks finished.');
    coreEvents.emit('all_complete');
}
