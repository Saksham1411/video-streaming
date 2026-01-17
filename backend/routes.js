import { Router } from "express";
import { startStream } from "./controller.js";

const router = Router()

router.post("/start-stream", startStream)

export default router