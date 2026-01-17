const ffmpeg = require('fluent-ffmpeg');
const ffmpegPath = require('ffmpeg-static');
const path = require('path');

if (ffmpegPath) ffmpeg.setFfmpegPath(ffmpegPath);

const outputPath = path.resolve('test_data', 'sample_video.mp4');

console.log('Generating test video...');

ffmpeg()
    .input('color=c=red:s=640x480')
    .inputOptions('-f lavfi')
    .outputOptions(['-t 5', '-pix_fmt yuv420p'])
    .save(outputPath)
    .on('end', () => {
        console.log('Test video created at:', outputPath);
    })
    .on('error', (err) => {
        console.error('Error:', err);
    });
