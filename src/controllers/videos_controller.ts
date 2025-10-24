import { type Request, type Response } from "express";
import { VideoService } from "../services/video_service.js";
import path from "path";
import { getSignedPlaylist } from "../utils/playlist2.js";
import { StorageService } from "../services/storage_service.js";
import VideoView from "../models/VideoView.js";
import Video from "../models/Video.js";
import { getGuestId } from "../middleware/guest_id.js";

export class VideoController {
    private videoService: VideoService;
    private storageService: StorageService;

    constructor(videoService: VideoService, storageService: StorageService) {
        this.videoService = videoService;
        this.storageService = storageService;
    }

    getAllVideos = async (_req: Request, res: Response) => {
        const videos = await this.videoService.getVideos();
        res.json(videos);
    };

    getVideoById = async (req: Request, res: Response) => {
        const video = await this.videoService.getVideoById(req.params.id);
        if (!video) return res.status(404).json({ error: "Video not found" });
        res.json(video);
    };

    getVideoProgress = async (req: Request, res: Response) => {
        try {
            const progress = await this.videoService.getVideoProgress(req.params.id);
            res.json(progress);
        } catch (err) {
            res.status(404).json({ error: "Video not found" });
        }
    };

    streamVideo = async (req: Request, res: Response) => {
        const { id: videoId, file } = req.params;

        try {
            // Master playlist
            const signedPlaylist = await getSignedPlaylist(videoId, file, 3600); // 1h expiry
            res.setHeader("Content-Type", "application/vnd.apple.mpegurl");
            return res.send(signedPlaylist);
        } catch (err: any) {
            console.error(`❌ Failed to serve ${file} for video ${videoId}:`, err);
            res.status(500).send("Internal server error");
        }
    };

    getVideos = async (req: Request, res: Response) => {
        try {
            const page = parseInt(req.query.page as string) || 1;
            const limit = parseInt(req.query.limit as string) || 10;

            const result = await this.videoService.getVideos(page, limit);

            res.json(result);
        } catch (err) {
            console.error(err);
            res.status(500).json({ success: false, error: "Failed to fetch videos" });
        }
    };

    viewVideo = async (req: Request, res: Response) => {
        try {
            const { id } = req.params; // videoId
            const userId = (req as any).user?.id;
            const guestId = !userId ? getGuestId(req) : null;

            const filter = { video: id } as { video: string, user?: string, guestId: string | null };
            if (userId) filter["user"] = userId;
            else filter["guestId"] = guestId;

            // Upsert (create if not exists)
            const view = await VideoView.findOneAndUpdate(
                filter,
                { $setOnInsert: filter },
                { upsert: true, new: true }
            );

            // If new view, increment counter on Video
            if (view.createdAt.getTime() === view.updatedAt?.getTime()) {
                await Video.findByIdAndUpdate(id, { $inc: { views: 1 } });
            }

            res.json({ success: true });
        } catch (err) {
            console.error("View error:", err);
            res.status(500).json({ success: false, error: "Failed to record view" });
        }
    };
}
