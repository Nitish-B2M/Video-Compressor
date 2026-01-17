import { Pool } from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const pool = new Pool({
    host: process.env.DB_HOST,
    port: parseInt(process.env.DB_PORT || '5432'),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
});

export async function initDB() {
    const createTableQuery = `
        CREATE TABLE IF NOT EXISTS videos (
            id SERIAL PRIMARY KEY,
            title VARCHAR(255),
            source_path TEXT,
            destination_path TEXT,
            initial_size BIGINT,
            final_size BIGINT,
            reduce_size BIGINT,
            time_est VARCHAR(50),
            time_taken VARCHAR(50),
            status VARCHAR(50),
            compressor_type VARCHAR(50),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            format_type VARCHAR(20)
        );
    `;
    await pool.query(createTableQuery);
}

export async function createVideoRecord(data: {
    title: string;
    source_path: string;
    destination_path: string;
    initial_size: number;
    status: string;
    compressor_type: string;
    format_type: string;
}) {
    const query = `
        INSERT INTO videos (title, source_path, destination_path, initial_size, status, compressor_type, format_type)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING id;
    `;
    const values = [
        data.title,
        data.source_path,
        data.destination_path,
        data.initial_size,
        data.status,
        data.compressor_type,
        data.format_type
    ];
    const res = await pool.query(query, values);
    return res.rows[0].id;
}

export async function updateVideoRecord(id: number, data: {
    final_size?: number;
    reduce_size?: number;
    time_taken?: string;
    status: string;
}) {
    const query = `
        UPDATE videos
        SET final_size = $1, reduce_size = $2, time_taken = $3, status = $4
        WHERE id = $5;
    `;
    const values = [
        data.final_size,
        data.reduce_size,
        data.time_taken,
        data.status,
        id
    ];
    await pool.query(query, values);
}

export async function updateVideoStatus(id: number, status: string) {
    const query = 'UPDATE videos SET status = $1 WHERE id = $2';
    await pool.query(query, [status, id]);
}

export async function closeDB() {
    await pool.end();
}
