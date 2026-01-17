import ffmpeg from 'fluent-ffmpeg';
import ffmpegPath from 'ffmpeg-static';
import fs from 'fs';
import path from 'path';

if (ffmpegPath) {
    ffmpeg.setFfmpegPath(ffmpegPath);
}

export type CompressionMode = 'basic' | 'optimal' | 'strong';

interface CompressionOptions {
    inputPath: string;
    outputPath: string;
    mode: CompressionMode;
    onStart?: (command: ffmpeg.FfmpegCommand) => void;
}

export function compressVideo({ inputPath, outputPath, mode, onStart }: CompressionOptions): Promise<{ initialSize: number, finalSize: number }> {
    return new Promise((resolve, reject) => {
        // Ensure destination dir exists
        const destDir = path.dirname(outputPath);
        if (!fs.existsSync(destDir)) {
            fs.mkdirSync(destDir, { recursive: true });
        }

        const initialSize = fs.statSync(inputPath).size;
        let command = ffmpeg(inputPath);

        // Apply settings based on mode
        switch (mode) {
            case 'basic':
                // Fast, decent quality
                command = command
                    .videoCodec('libx264')
                    .outputOptions(['-crf 28', '-preset veryfast']);
                break;
            case 'optimal':
                // Balanced (Default)
                command = command
                    .videoCodec('libx264')
                    .outputOptions(['-crf 23', '-preset medium']);
                break;
            case 'strong':
                // High compression, slower
                command = command
                    .videoCodec('libx264')
                    .outputOptions(['-crf 32', '-preset slower']);
                break;
        }

        if (onStart) {
            onStart(command);
        }

        command
            .on('end', () => {
                const finalSize = fs.statSync(outputPath).size;
                resolve({ initialSize, finalSize });
            })
            .on('error', (err) => {
                console.error(`Error compressing ${inputPath}:`, err);
                reject(err);
            })
            .save(outputPath);
    });
}
