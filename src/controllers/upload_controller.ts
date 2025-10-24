import { type Request, type Response } from "express";
import { VideoService } from "../services/video_service.js";
import type { FFmpegWorker } from "../services/ffmpeg_worker.js";

export class UploadController {
    private videoService: VideoService;
    private ffmpegWorker: FFmpegWorker;

    constructor(videoService: VideoService, ffmpegWorker: FFmpegWorker) {
        this.videoService = videoService;
        this.ffmpegWorker = ffmpegWorker;
    }

    uploadVideo = async (req: Request, res: Response) => {
        try {
            // Explicitly cast req.files
            const files = req.files as { [fieldname: string]: Express.Multer.File[] };

            const { title, price } = req.body;
            const videoFile = files?.["video"]?.[0];
            const thumbnail = files?.["thumbnail"]?.[0];
            // const file = req.file;

            if (!videoFile) {
                return res.status(400).json({ success: false, error: "No file uploaded" });
            }

            // 👇 Assume you attach userId from JWT middleware
            const userId = (req as any).user.id;

            const video = await this.videoService.createVideo(
                title || "Untitled",
                videoFile.filename,
                userId,
                price
            );

            const videoId = video._id.toString();

            // Fire off FFmpeg in background (don’t block response)
            this.ffmpegWorker.processVideo(videoId, videoFile.path, thumbnail).catch(console.error);

            res.json({
                success: true,
                videoId,
                message: "Video uploaded and queued for processing",
            });
        } catch (err) {
            console.error(err);
            res.status(500).json({ success: false, error: "Upload failed" });
        }
    };
}
