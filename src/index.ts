import yargs from 'yargs';
import { hideBin } from 'yargs/helpers';
import { initDB, closeDB } from './db';
import { runCompression } from './core';
import { CompressionMode } from './compressor';

async function main() {
    // Init DB
    try {
        await initDB();
        console.log('Database initialized.');
    } catch (err) {
        console.error('Failed to initialize database:', err);
        process.exit(1);
    }

    const argv = await yargs(hideBin(process.argv))
        .option('roots', {
            alias: 'r',
            type: 'array',
            description: 'Root paths to scan for videos',
            demandOption: true,
        })
        .option('dest', {
            alias: 'd',
            type: 'string',
            description: 'Destination folder',
            demandOption: true,
        })
        .option('mode', {
            alias: 'm',
            choices: ['basic', 'optimal', 'strong'] as const,
            default: 'optimal',
            description: 'Compression mode',
        })
        .option('concurrency', {
            alias: 'c',
            type: 'number',
            default: 5,
            description: 'Max concurrent compressions',
        })
        .help()
        .parse();

    const roots = argv.roots.map(String);
    const destination = argv.dest;
    const mode = argv.mode as CompressionMode;
    const concurrency = argv.concurrency;

    await runCompression({ roots, destination, mode, concurrency });

    await closeDB();
}

main().catch(async err => {
    console.error('Fatal error:', err);
    await closeDB();
    process.exit(1);
});
