import express from "express";
import multer from "multer";
import { UploadController } from "../controllers/upload_controller.js";
import { VideoService } from "../services/video_service.js";
import { FFmpegWorker } from "../services/ffmpeg_worker.js";
import { CreatorController } from "../controllers/creator_controller.js";
import { StorageService } from "../services/storage_service.js";
import { authMiddleware } from "../middleware/auth.js";

const upload = multer({ dest: "uploads/" });

export default () => {
    const router = express.Router();
    const videoService = new VideoService();
    const ffmpegWorker = new FFmpegWorker(videoService);
    const uploadController = new UploadController(videoService, ffmpegWorker);
    const storage = new StorageService();
    const controller = new CreatorController(storage);

    router.post("/", authMiddleware, upload.fields([
        { name: "video", maxCount: 1 },
        { name: "thumbnail", maxCount: 1 },
    ]), uploadController.uploadVideo);
    router.post("/apply", upload.fields([
        { name: "avatarImageFile", maxCount: 1 },
        { name: "bannerImageFile", maxCount: 1 },
    ]), controller.apply);
    router.post("/:id/review", controller.review);

    return router;
};
