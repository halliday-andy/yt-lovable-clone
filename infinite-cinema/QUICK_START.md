# Quick Start Guide

## One-Click Startup

Double-click: `start-all.bat`

Starts:
1. Redis (localhost:6379)
2. Next.js (http://localhost:3000)
3. Worker (background processing)

## One-Click Shutdown

Double-click: `stop-all.bat`

## What You Need Running

### Required Services:
- Redis - Job queue for video processing
- Next.js - Web interface
- Worker - Processes videos

### Already Configured (No Action Needed):
- FFmpeg - Code uses full path (C:/ffmpeg/bin/)
- Environment vars - Loaded from .env.local
- Database - Supabase auto-connects

## Daily Usage

1. Double-click `start-all.bat`
2. Go to http://localhost:3000
3. Login with: `changeme`
4. Upload videos, search, enjoy!
5. When done: `stop-all.bat`

## Troubleshooting

**Redis connection failed?**
- Run `start-all.bat`

**Worker not processing?**
- Make sure `start-all.bat` is running

**Port 3000 in use?**
- Run `stop-all.bat` then `start-all.bat`

---

TL;DR: Double-click `start-all.bat` and you're ready! 🚀
