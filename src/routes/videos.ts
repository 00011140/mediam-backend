import express from "express";
import { VideoController } from "../controllers/videos_controller.js";
import { VideoService } from "../services/video_service.js";
import { StorageService } from "../services/storage_service.js";

export default () => {
    const router = express.Router();
    const videoService = new VideoService();
    const storageService = new StorageService();
    const videoController = new VideoController(videoService, storageService);

    router.get("/", videoController.getAllVideos);
    router.get("/:id", videoController.getVideoById);
    router.get("/:id/playlist/:file", videoController.streamVideo);
    router.get("/:id/progress", videoController.getVideoProgress);
    router.get("/:id/views", videoController.viewVideo);

    return router;
};
