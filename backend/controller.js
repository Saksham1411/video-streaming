import { spawn } from "child_process";
import { cleanStreams, waitForFile } from "./utils.js";
import path from "path";

const STREAM_DIR = path.join(process.cwd(), "streams")
let ffmpegProcess = null

export const startStream = async (req, res) => {
    const { videoUrl } = req.body
    if (!videoUrl) {
        return res.status(400).json({ error: "videoUrl required" })
    }

    // Stop previous stream if running
    if (ffmpegProcess) {
        ffmpegProcess.kill("SIGKILL")
        ffmpegProcess = null
    }

    cleanStreams()

    const args = [
        "-y",
        "-fflags", "+genpts",

        "-re", // set speed to 1.0x
        "-i", videoUrl,
        // normalize input
        "-map", "0:v:0",
        "-map", "0:a:0?",

        "-c:v", "libx264",
        "-preset", "veryfast",
        "-profile:v", "main",
        "-pix_fmt", "yuv420p",
        "-r", "25",
        "-g", "50",
        "-keyint_min", "50",

        "-c:a", "aac",
        "-ar", "48000",
        "-ac", "2",
        "-b:a", "128k",

        // HLS
        "-f", "hls",
        "-hls_time", "6",
        "-hls_list_size", "10",
        "-hls_flags", "delete_segments+append_list",
        "-hls_segment_filename",
        path.join(STREAM_DIR, "seg_%03d.ts"),
        path.join(STREAM_DIR, "master.m3u8")
    ]
    ffmpegProcess = spawn("ffmpeg", args)

    ffmpegProcess.stderr.on("data", data => {
        console.log("[FFMPEG]", data.toString())
    })

    ffmpegProcess.on("close", code => {
        console.log("FFmpeg exited with code", code)
    })
    await waitForFile(`${STREAM_DIR}/master.m3u8`, 60 * 1000 )
    res.json({
        streamUrl: "/streams/master.m3u8"
    })
}

