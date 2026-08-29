# Backend - Live HLS Video Streaming Server

Node.js + Express + FFmpeg backend service for live video transcoding into HLS segments.

## 🚀 Quick Start

```bash
# Install dependencies
npm install

# Start server (runs on port 3000)
npm start
```

## 🔌 Endpoints

- **`POST /start-stream`**: Starts transcoding a video from a remote URL.
  ```json
  // Request
  { "videoUrl": "https://example.com/video.mp4" }

  // Response
  { "streamUrl": "/streams/master.m3u8" }
  ```
- **`GET /streams/*`**: Serves the generated `.m3u8` playlist and `.ts` video chunks statically.

For complete documentation, architecture diagrams, and FFmpeg parameter breakdown, please refer to the [Root README](../README.md).

