# Video Processing Pipeline

## Prerequisites

### FFmpeg Installation

FFmpeg is required for all video processing operations (proxy generation, clip extraction, etc.).

**Installation:**

- **Windows**: Download from [ffmpeg.org](https://ffmpeg.org/download.html) or install via chocolatey:
  ```bash
  choco install ffmpeg
  ```

- **macOS**: Install via Homebrew:
  ```bash
  brew install ffmpeg
  ```

- **Linux**: Install via package manager:
  ```bash
  sudo apt-get install ffmpeg  # Debian/Ubuntu
  sudo yum install ffmpeg      # CentOS/RHEL
  ```

After installation, verify FFmpeg is available:
```bash
ffmpeg -version
```

## Proxy Generation

The system generates 480p proxy videos from master files for efficient AI processing.

**FFmpeg Command Used:**
```bash
ffmpeg -i input.mp4 -vf scale=-2:480 -c:v libx264 -crf 23 -preset fast -c:a aac -b:a 128k proxy.mp4
```

**Parameters:**
- `-vf scale=-2:480`: Scale to 480p height, maintain aspect ratio
- `-c:v libx264`: H.264 video codec
- `-crf 23`: Constant Rate Factor (quality, lower = better)
- `-preset fast`: Encoding speed preset
- `-c:a aac -b:a 128k`: AAC audio at 128kbps

## Storage Flow

1. **Upload**: Master file uploaded to Supabase Storage temporarily
2. **Proxy Generation**: FFmpeg creates 480p proxy
3. **Storage**: Proxy uploaded to Supabase Storage (`video-proxies` bucket)
4. **Optional**: Master can be moved to S3 Glacier for long-term cold storage

## Usage

```typescript
import { generateAndUploadProxy } from '@/lib/processing/proxy-generator';

// Generate proxy from local file
await generateAndUploadProxy(videoId, userId, '/path/to/master.mp4');

// Generate proxy from Supabase Storage
await generateProxyFromStorage(videoId, userId, storagePath);
```
