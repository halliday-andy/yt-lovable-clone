# Supabase Database Setup

This directory contains SQL migration files for setting up the Infinite Cinema database in Supabase.

## Running Migrations

Run these migrations **in order** in the Supabase SQL Editor (Dashboard > SQL Editor):

1. `00001_extensions.sql` - Enable required PostgreSQL extensions (vector, pg_trgm)
2. `00002_core_tables.sql` - Create all core tables
3. `00003_rls_policies.sql` - Enable Row Level Security and create policies
4. `00004_functions.sql` - Create utility functions and triggers
5. `00005_storage.sql` - Create storage bucket policies

## Manual Steps After Migrations

After running the SQL migrations, you need to manually create storage buckets:

1. Go to Supabase Dashboard > Storage
2. Create bucket: `video-proxies` (set to **Private**)
3. Create bucket: `thumbnails` (set to **Public**)

## Schema Overview

### Core Tables

- **entities** - Knowledge graph nodes (people, places, objects, concepts)
- **videos** - Source video files with metadata and processing status
- **video_entities** - Links videos to entities with role information
- **narrative_blocks** - Semantic chapters/segments within videos
- **atoms** - Searchable moments with vector embeddings
- **transcripts** - Structured transcript data with speaker segments
- **upload_batches** - Bulk upload tracking
- **upload_batch_items** - Individual items in a bulk upload

### Vector Search

The schema uses pgvector for semantic search:
- 1536-dimension vectors (OpenAI embedding size)
- IVFFlat indexes for fast similarity search
- `search_atoms()` function for querying

### Row Level Security

All tables have RLS enabled. Users can only access their own data:
- Direct ownership for `entities`, `videos`, `upload_batches`
- Ownership via video for `atoms`, `narrative_blocks`, `transcripts`, `video_entities`
