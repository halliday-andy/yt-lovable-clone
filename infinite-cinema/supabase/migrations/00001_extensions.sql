-- Migration: 00001_extensions
-- Description: Enable required PostgreSQL extensions
-- Run this FIRST in Supabase SQL Editor

-- Enable vector extension for embeddings (1536-dimension vectors)
CREATE EXTENSION IF NOT EXISTS vector;

-- Enable trigram extension for fuzzy text search
CREATE EXTENSION IF NOT EXISTS pg_trgm;
