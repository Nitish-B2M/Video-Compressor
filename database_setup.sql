-- Database: video_manager

-- DROP DATABASE IF EXISTS video_manager;

-- CREATE DATABASE video_manager
--     WITH
--     OWNER = postgres
--     ENCODING = 'UTF8'
--     CONNECTION LIMIT = -1;

-- Table: public.videos

-- DROP TABLE IF EXISTS public.videos;

CREATE TABLE IF NOT EXISTS public.videos (
    id SERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    source_path TEXT NOT NULL,
    destination_path TEXT NOT NULL,
    initial_size BIGINT,
    final_size BIGINT,
    reduce_size BIGINT,
    time_taken VARCHAR(50),
    status VARCHAR(50) DEFAULT 'processing',
    compressor_type VARCHAR(50),
    format_type VARCHAR(20),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Index for faster history queries
CREATE INDEX IF NOT EXISTS idx_videos_created_at ON public.videos (created_at DESC);