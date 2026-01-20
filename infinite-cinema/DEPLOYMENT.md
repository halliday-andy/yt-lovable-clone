# Haiya.ai Deployment Guide

## Prerequisites

1. **Domain**: haiya.ai (GoDaddy)
2. **Hosting**: Vercel (recommended) or other Next.js hosting
3. **Database**: Supabase
4. **Storage**: AWS S3 + Supabase Storage
5. **APIs**: Google Gemini, ElevenLabs, OpenAI

## Environment Variables

Create `.env.local` file with all required variables:

```bash
# Admin Password (for testing access)
ADMIN_PASSWORD=your_secure_password_here

# Supabase
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key

# AWS S3
AWS_ACCESS_KEY_ID=your_aws_key
AWS_SECRET_ACCESS_KEY=your_aws_secret
AWS_REGION=us-east-1
AWS_S3_BUCKET=your_bucket_name

# AI Services
GOOGLE_AI_API_KEY=your_gemini_api_key
ELEVENLABS_API_KEY=your_elevenlabs_key
OPENAI_API_KEY=your_openai_key

# Application
NEXT_PUBLIC_APP_URL=https://haiya.ai
NODE_ENV=production
```

## Deployment Steps

### 1. Prepare Repository

```bash
cd infinite-cinema
git add -A
git commit -m "feat: rebrand to Haiya.ai with public landing page"
git push origin main
```

### 2. Deploy to Vercel

#### Option A: Vercel CLI

```bash
# Install Vercel CLI
npm i -g vercel

# Login
vercel login

# Deploy
vercel --prod
```

#### Option B: Vercel Dashboard

1. Go to [vercel.com](https://vercel.com)
2. Import Git repository
3. Select `infinite-cinema` project
4. Configure:
   - **Framework Preset**: Next.js
   - **Build Command**: `npm run build`
   - **Output Directory**: `.next`
   - **Install Command**: `npm install`
5. Add all environment variables
6. Deploy

### 3. Configure Custom Domain (haiya.ai)

#### In Vercel:

1. Go to Project Settings → Domains
2. Add domain: `haiya.ai`
3. Add domain: `www.haiya.ai` (optional)
4. Copy provided DNS records

#### In GoDaddy:

1. Login to GoDaddy
2. Go to DNS Management for haiya.ai
3. Add Vercel DNS records:

**A Record:**
```
Type: A
Name: @
Value: 76.76.21.21
TTL: 600
```

**CNAME Record:**
```
Type: CNAME
Name: www
Value: cname.vercel-dns.com
TTL: 600
```

4. Save changes (can take 24-48 hours to propagate)

### 4. Configure Redis (for Worker)

**Option A: Upstash Redis** (Recommended)

1. Go to [upstash.com](https://upstash.com)
2. Create new database
3. Copy connection string
4. Add to Vercel environment variables:

```bash
REDIS_URL=your_upstash_redis_url
```

**Option B: Redis Cloud**

1. Go to [redis.com/cloud](https://redis.com/cloud)
2. Create free tier database
3. Get connection details
4. Add to environment variables

### 5. Deploy Worker Separately

The background worker needs to run separately from the web app.

**Option A: Vercel Cron Jobs**

Add to `vercel.json`:

```json
{
  "crons": [{
    "path": "/api/cron/process-videos",
    "schedule": "*/5 * * * *"
  }]
}
```

**Option B: Railway/Render**

Deploy worker as separate service:

```bash
# On Railway or Render
npm run worker
```

## Post-Deployment Checklist

- [ ] Domain DNS propagated and HTTPS working
- [ ] Admin password gate functional
- [ ] Public landing page loads correctly
- [ ] Admin login redirects to dashboard
- [ ] All environment variables set
- [ ] Database migrations applied
- [ ] Redis connection working
- [ ] Worker processing jobs
- [ ] S3 uploads working
- [ ] Test video upload end-to-end

## Security Notes

1. **Admin Password**: Change default password immediately
2. **Rate Limiting**: Configure in Vercel or use Upstash Rate Limiting
3. **CORS**: Configured in `next.config.js` to only allow haiya.ai domain
4. **API Keys**: Never commit to git, use Vercel environment variables
5. **Token Expiry**: Admin tokens expire after 24 hours

## Monitoring

### Set up Monitoring:

1. **Vercel Analytics**: Enable in Vercel dashboard
2. **Error Tracking**: Configure Sentry
3. **Uptime Monitoring**: Use UptimeRobot or Vercel's built-in
4. **Logs**: Check Vercel logs dashboard regularly

### Performance Optimization:

- Enable Vercel Edge Caching
- Configure Image Optimization
- Set up CDN for static assets
- Monitor Core Web Vitals

## Troubleshooting

### Issue: Admin password not working
**Solution**: Check `ADMIN_PASSWORD` environment variable is set in Vercel

### Issue: Database connection error
**Solution**: Verify Supabase URL and keys are correct

### Issue: Video processing stuck
**Solution**: Check Redis connection and worker logs

### Issue: Domain not resolving
**Solution**: Verify DNS records in GoDaddy, wait for propagation (up to 48h)

### Issue: Build fails
**Solution**: Check build logs in Vercel, ensure all dependencies installed

## Rollback Plan

If deployment fails:

1. Revert to previous commit: `git revert HEAD`
2. Or rollback in Vercel dashboard: Deployments → Select previous → Promote to Production

## Support

For deployment issues:
- Check Vercel logs
- Review environment variables
- Test locally first: `npm run build && npm start`
- Contact: [Your contact email]

---

**Last Updated**: 2026-01-20
**Version**: 1.0.0
**Status**: Ready for Production
