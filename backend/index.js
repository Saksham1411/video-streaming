
import express from "express";
import { v4 as uuid } from "uuid";
import cors from 'cors'
import path from 'path'
import fs from 'fs'
import router from "./routes.js";

const app = express();
app.use(express.json());
app.use(cors());


const STREAM_DIR = path.join(process.cwd(), "streams")
if (!fs.existsSync(STREAM_DIR)) {
  fs.mkdirSync(STREAM_DIR)
}

// Serve HLS files
app.use("/streams", express.static(STREAM_DIR))
app.use("/", router)

app.listen('3000', () => {
  console.log(`server is running on port 3000`);
})
