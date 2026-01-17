import fg from 'fast-glob';
import path from 'path';

const VIDEO_EXTENSIONS = ['mp4', 'mkv', 'mov', 'avi', 'flv', 'wmv', 'ts', 'webm'];

/**
 * Scans directories for video files.
 * @param paths Single path or array of paths to scan.
 * @returns Promise<string[]> Array of absolute file paths.
 */
export async function scanForVideos(paths: string | string[]): Promise<string[]> {
    const searchPaths = Array.isArray(paths) ? paths : [paths];
    const allFiles: string[] = [];

    for (const searchPath of searchPaths) {
        // fast-glob requires forward slashes even on Windows
        const normalizedPath = searchPath.replace(/\\/g, '/');
        // Construct pattern: /path/to/dir/**/*.{mp4,mkv,...}
        const pattern = path.posix.join(normalizedPath, `**/*.{${VIDEO_EXTENSIONS.join(',')}}`);

        try {
            const files = await fg(pattern, { absolute: true, caseSensitiveMatch: false });
            allFiles.push(...files);
        } catch (error) {
            console.error(`Error scanning path ${searchPath}:`, error);
        }
    }

    // Remove duplicates just in case
    return Array.from(new Set(allFiles));
}
