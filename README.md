# 🎥 Real-Time HLS Video Streaming Pipeline

A full-stack video streaming platform built with **Node.js, Express, FFmpeg, React, TypeScript, and HLS.js**. It enables on-demand, real-time transcoding of remote video URLs into an adaptive **HTTP Live Streaming (HLS)** format for seamless browser playback without buffering or requiring complete video downloads.

---

## 📑 Table of Contents

- [What Problem This Solves](#-what-problem-this-solves)
- [How It Works (Architecture & Workflow)](#-how-it-works-architecture--workflow)
- [Tech Stack](#-tech-stack)
- [Project Structure](#-project-structure)
- [Deep Dive: FFmpeg Transcoding Pipeline](#-deep-dive-ffmpeg-transcoding-pipeline)
- [API Reference](#-api-reference)
- [Prerequisites](#-prerequisites)
- [Getting Started](#-getting-started)
  - [1. Backend Setup](#1-backend-setup)
  - [2. Frontend Setup](#2-frontend-setup)
- [Key Features](#-key-features)
- [Platform Considerations & Future Enhancements](#-platform-considerations--future-enhancements)

---

## 💡 What Problem This Solves

Traditional web video playback often relies on **progressive downloading** of raw MP4/MKV files:
1. **High Bandwidth & Buffering**: Downloading large multi-gigabyte video files creates massive network overhead, slow initial start times, and frequent buffering on constrained connections.
2. **Format Incompatibilities**: Many browser video players do not natively support container formats like MKV, AVI, or non-standard audio/video codecs.
3. **No Dynamic / Live Transcoding**: Converting videos offline requires significant preparation time, dedicated storage for multiple versions, and manual uploads.
4. **Disk & Memory Exhaustion**: Storing complete streaming history for long video streams consumes uncontrolled disk space.

### 🌟 The Solution
This project implements a **live, just-in-time HLS conversion engine**:
- **On-Demand Streaming**: Takes any downloadable video URL (MP4, MKV, web link) and starts converting it on the fly.
- **Segmented Playback**: Breaks the video into 6-second MPEG-TS chunks (`.ts`) indexed by a dynamic `.m3u8` playlist.
- **Sliding Window Storage**: Uses HLS segment rotation (`delete_segments`) to keep only active chunks in memory/disk, preventing storage bloat.
- **Low-Latency Start**: The client begins playback within seconds as soon as the first segment and master playlist are generated.
- **Universal Browser Compatibility**: Leverages `hls.js` with fallback to native Safari HLS.

---

## 🏗️ How It Works (Architecture & Workflow)

```
┌─────────────────┐       1. POST /start-stream (videoUrl)      ┌─────────────────────────┐
│                 ├────────────────────────────────────────────►│                         │
│  React Frontend │                                             │   Node.js / Express     │
│    (HLS.js)     │◄────────────────────────────────────────────┤        Backend          │
│                 │       4. Response { streamUrl }             └──────────┬──────────────┘
└────────┬────────┘                                                        │
         │                                                        2. Spawn FFmpeg Process
         │ 5. GET /streams/master.m3u8 & seg_XXX.ts                        │
         │                                                                 ▼
         ▼                                                      ┌─────────────────────────┐
┌─────────────────┐       3. Transcodes & Writes Segments       │     FFmpeg Engine       │
│  Static Stream  │◄────────────────────────────────────────────┤  (Pulls remote video,   │
│   Directory     │                                             │   chops into .ts chunks)│
│  (streams/)     │                                             └─────────────────────────┘
└─────────────────┘
```

### End-to-End Execution Flow

1. **Stream Request**: The user enters a remote video URL in the React frontend and clicks **"Start Streaming"**.
2. **Process Management**:
   - The backend checks if a previous FFmpeg stream is running. If so, it terminates the process tree to free up CPU and GPU resources.
   - Cleans the `streams/` directory to clear old chunks.
3. **Live Transcoding**:
   - The backend spawns an `ffmpeg` child process that streams the remote video at native speed (`-re`), transcodes video into H.264 (`yuv420p`, 25fps) and audio into AAC (48kHz, 128kbps stereo).
   - Generates 6-second `.ts` segment chunks and continuously updates `master.m3u8`.
4. **Readiness Polling**:
   - The backend waits until `master.m3u8` is written to disk before returning a response (`waitForFile`).
5. **Playback**:
   - Backend sends `{ streamUrl: "/streams/master.m3u8" }` back to the frontend.
   - The React app binds the stream URL to `hls.js`, attaching it to the `<video>` element for continuous live playback.

---

## 🛠️ Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Backend** | Node.js, Express 5, FFmpeg (via `child_process`), CORS, UUID |
| **Frontend** | React 19, TypeScript, Vite, HLS.js |
| **Streaming Protocol** | HLS (HTTP Live Streaming) - H.264 Video / AAC Audio in MPEG-TS (`.ts`) + `.m3u8` |
| **Tooling & Linter** | ESLint 9, Vite 6, TypeScript 5 |

---

## 📁 Project Structure

```
video-streaming/
├── README.md                 # Root documentation (this file)
├── backend/                  # Node.js & Express API Server
│   ├── controller.js         # FFmpeg process management, stream starting/stopping
│   ├── index.js              # Express app, static routes, middleware
│   ├── package.json          # Backend dependencies (express, cors, uuid)
│   ├── routes.js             # API route definitions (/start-stream)
│   ├── utils.js              # Helpers: cleanStreams(), waitForFile()
│   ├── notes.txt             # Reference notes & sample video links
│   └── streams/              # Dynamic output directory for .m3u8 & .ts segments
└── frontend/                 # React 19 + TypeScript + Vite Client
    ├── index.html            # Single page HTML template
    ├── package.json          # Frontend dependencies (react, hls.js, vite)
    ├── tsconfig.json         # TypeScript configuration
    ├── vite.config.ts        # Vite configuration
    └── src/
        ├── App.tsx           # Video URL input UI & HLS video player component
        ├── index.css         # Minimal modern styling
        └── main.tsx          # React application root mount
```

---

## 🔬 Deep Dive: FFmpeg Transcoding Pipeline

The core transcoding arguments inside [`backend/controller.js`](backend/controller.js) are configured for real-time live HLS delivery:

```javascript
const args = [
    "-y",                               // Overwrite output files without asking
    "-fflags", "+genpts",               // Generate missing PTS (presentation timestamps)
    "-re",                              // Read input at native frame rate (simulates live broadcast)
    "-i", videoUrl,                     // Remote source video URL

    // Stream mapping (Video + primary audio)
    "-map", "0:v:0",
    "-map", "0:a:0?",

    // Video encoding options
    "-c:v", "libx264",                  // Encode video using H.264 codec
    "-preset", "veryfast",              // Encoding speed vs compression trade-off
    "-profile:v", "main",               // H.264 Main Profile for wide device compatibility
    "-pix_fmt", "yuv420p",              // Standard 8-bit color space compatible with all browsers
    "-r", "25",                         // Frame rate fixed at 25 fps
    "-g", "50",                         // GOP size (Keyframe / IDR every 50 frames = 2 seconds)
    "-keyint_min", "50",                // Minimum IDR interval for clean chunk slicing

    // Audio encoding options
    "-c:a", "aac",                      // AAC audio codec
    "-ar", "48000",                     // 48 kHz sample rate
    "-ac", "2",                         // Stereo 2-channel audio
    "-b:a", "128k",                     // 128 kbps audio bitrate

    // HLS Segmenter options
    "-f", "hls",                        // Output format: HLS
    "-hls_time", "6",                   // Target segment duration: 6 seconds
    "-hls_list_size", "10",             // Maintain sliding window of 10 segments in playlist
    "-hls_flags", "delete_segments+append_list", // Automatically delete expired .ts files
    "-hls_segment_filename", path.join(STREAM_DIR, "seg_%03d.ts"),
    path.join(STREAM_DIR, "master.m3u8")
];
```

---

## 🔌 API Reference

### Start Stream
Initiates FFmpeg transcoding for the provided video URL and returns the live stream path.

- **Endpoint**: `POST /start-stream`
- **Headers**: `Content-Type: application/json`
- **Request Body**:
  ```json
  {
    "videoUrl": "https://example.com/sample-video.mp4"
  }
  ```
- **Success Response (200 OK)**:
  ```json
  {
    "streamUrl": "/streams/master.m3u8"
  }
  ```
- **Error Response (400 Bad Request)**:
  ```json
  {
    "error": "videoUrl required"
  }
  ```

### Static Stream Delivery
- **Endpoint**: `GET /streams/master.m3u8` — Fetches current HLS playlist index.
- **Endpoint**: `GET /streams/seg_XXX.ts` — Fetches individual video chunks.

---

## ⚙️ Prerequisites

Before running the project, ensure you have:
1. **Node.js**: `v18.0.0` or higher installed ([Download Node.js](https://nodejs.org/)).
2. **FFmpeg**: Installed and added to your system's `PATH` ([Download FFmpeg](https://ffmpeg.org/download.html)).
   - Verify installation:
     ```bash
     ffmpeg -version
     ```

---

## 🚀 Getting Started

### 1. Backend Setup

Open a terminal in the root directory:

```bash
# Navigate to the backend directory
cd backend

# Install dependencies
npm install

# Start the Express server
npm start
```
The backend server will start on **`http://localhost:3000`**.

### 2. Frontend Setup

Open a second terminal:

```bash
# Navigate to the frontend directory
cd frontend

# Install dependencies
npm install

# Start the Vite development server
npm run dev
```
The frontend client will open on **`http://localhost:5173`**.

---

## 📺 Testing the Stream

1. Open `http://localhost:5173` in your browser.
2. In the input box, enter any publicly accessible direct video URL (e.g. MP4, MKV, WebM) or test link.
3. Click **"Start Streaming"**.
4. The video will initialize and start playing via HLS chunks automatically.

---

## 🛡️ Key Features

- ✅ **Instant Transcoding**: Stream videos without pre-rendering or converting beforehand.
- ✅ **Sliding-Window Cache**: Auto-deletes old `.ts` segment files to protect server disk space.
- ✅ **Clean Process Management**: Kills any existing FFmpeg instance before starting a new stream to prevent orphan processes.
- ✅ **Adaptive Media Compatibility**: Standardizes disparate video formats into universal H.264/AAC for HTML5 playback.
- ✅ **Cross-Browser Support**: Plays on Chrome, Edge, Firefox, and Safari seamlessly via `hls.js`.

---

## 🔮 Platform Considerations & Future Enhancements

- **Operating System Portability**: The current implementation of `stopFFmpeg()` uses Windows `taskkill /PID <pid> /T /F`. For Linux / macOS cross-compatibility, this can be adapted to `process.kill(-pid)` with detached process groups.
- **Adaptive Bitrate Streaming (ABR)**: Extending FFmpeg outputs into multiple renditions (1080p, 720p, 480p) to dynamically adapt to client network fluctuations.
- **Multi-Track Audio & Subtitles**: Code supports expanding audio/subtitle mappings (`-map 0:a:1?`, `-c:s webvtt`).
- **Multi-Client Session Isolation**: Creating unique sub-folders under `streams/<sessionId>/` using UUIDs to support multiple simultaneous users.

