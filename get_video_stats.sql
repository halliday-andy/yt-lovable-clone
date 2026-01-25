-- Get video details
SELECT 
    id,
    title,
    duration_seconds,
    status,
    youtube_url,
    processing_completed_at
FROM videos 
WHERE duration_seconds > 2000 
ORDER BY created_at DESC 
LIMIT 1;

-- Count atoms for this video
SELECT 
    v.title,
    COUNT(a.id) as total_atoms,
    COUNT(DISTINCT a.block_id) as total_narrative_blocks,
    AVG(a.end_time_seconds - a.start_time_seconds) as avg_atom_duration_seconds,
    MIN(a.start_time_seconds) as first_atom_start,
    MAX(a.end_time_seconds) as last_atom_end
FROM videos v
LEFT JOIN atoms a ON v.id = a.video_id
WHERE v.duration_seconds > 2000
GROUP BY v.id, v.title
ORDER BY v.created_at DESC
LIMIT 1;

-- Get emotion breakdown
SELECT 
    a.emotion,
    COUNT(*) as count,
    ROUND(COUNT(*) * 100.0 / (SELECT COUNT(*) FROM atoms WHERE video_id IN (SELECT id FROM videos WHERE duration_seconds > 2000 ORDER BY created_at DESC LIMIT 1)), 2) as percentage
FROM atoms a
WHERE a.video_id IN (SELECT id FROM videos WHERE duration_seconds > 2000 ORDER BY created_at DESC LIMIT 1)
GROUP BY a.emotion
ORDER BY count DESC;

-- Get narrative blocks summary
SELECT 
    nb.scene_type,
    COUNT(*) as block_count,
    AVG(nb.end_time_seconds - nb.start_time_seconds) as avg_duration_seconds
FROM narrative_blocks nb
WHERE nb.video_id IN (SELECT id FROM videos WHERE duration_seconds > 2000 ORDER BY created_at DESC LIMIT 1)
GROUP BY nb.scene_type
ORDER BY block_count DESC;
