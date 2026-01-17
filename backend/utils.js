import fs from 'fs';
import path from "path";

const STREAM_DIR = path.join(process.cwd(), "streams")

export function cleanStreams() {
  if (!fs.existsSync(STREAM_DIR)) return
  fs.readdirSync(STREAM_DIR).forEach(file => {
    fs.unlinkSync(path.join(STREAM_DIR, file))
  })
}

export function waitForFile(filePath, timeoutMs) {
  const start = Date.now()

  return new Promise((resolve, reject) => {
    const interval = setInterval(() => {
      if (fs.existsSync(filePath)) {
        clearInterval(interval)
        resolve()
      }

      if (Date.now() - start > timeoutMs) {
        clearInterval(interval)
        reject()
      }
    }, 300)
  })
}
