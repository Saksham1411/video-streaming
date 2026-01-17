import { useEffect, useRef, useState } from "react";
import Hls from "hls.js";

export default function App() {
  const [videoUrl, setVideoUrl] = useState("");
  const [streamUrl, setStreamUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const videoRef = useRef(null);

  const startStreaming = async () => {
    if (!videoUrl) return alert("Enter a video URL");

    try {
      setLoading(true);

      const res = await fetch("http://localhost:3000/start-stream", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ videoUrl }),
      });

      if (!res.ok) throw new Error("Failed to start stream");

      const data = await res.json();
      // await new Promise((resolve) => setTimeout(() => resolve(null), 5000));
      setStreamUrl(`http://localhost:3000${data.streamUrl}`);
    } catch (err) {
      console.error(err);
      alert("Error starting stream");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!streamUrl || !videoRef.current) return;

    let hls: Hls;

    if (Hls.isSupported()) {
      hls = new Hls();

      hls.loadSource(streamUrl);
      hls.attachMedia(videoRef.current);

      hls.on(Hls.Events.ERROR, (_, data) => {
        console.error("HLS error:", data);
      });
    } else if (videoRef.current.canPlayType("application/vnd.apple.mpegurl")) {
      videoRef.current.src = streamUrl;
    }

    return () => {
      if (hls) hls.destroy();
    };
  }, [streamUrl]);

  return (
    <div className="container">
      <h2>🎥 Live HLS Video Streaming</h2>

      {!streamUrl && (
        <div className="flex">
          <input
            type="text"
            placeholder="Paste downloadable video URL"
            value={videoUrl}
            onChange={(e) => setVideoUrl(e.target.value)}
            style={{ width: "70%", padding: 8 }}
          />

          <button
            onClick={startStreaming}
            disabled={loading}
            style={{ marginLeft: 10 }}
          >
            {loading ? "Starting..." : "Start Streaming"}
          </button>
        </div>
      )}

      {streamUrl && (
        <div style={{ marginTop: 20 }}>
          <video
            ref={videoRef}
            controls
            autoPlay
            style={{ width: "100%", maxWidth: 800 }}
          />
        </div>
      )}
    </div>
  );
}
