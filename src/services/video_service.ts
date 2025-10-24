// services/VideoService.ts
import Video, { IVideoDocument } from "../models/Video.js";

export class VideoService {
    // ✅ Create a new video
    async createVideo(title: string, filename: string, userId: string, price: number): Promise<IVideoDocument> {
        const video = new Video({ title, price, filename, status: "queued", user: userId, });
        return await video.save();
    }

    // ✅ Get video by ID
    async getVideoById(id: string): Promise<IVideoDocument | null> {
        return await Video.findById(id);
    }

    // ✅ Get progress fields only
    async getVideoProgress(id: string) {
        const video = await Video.findById(id).select(
            "status upload_progress transcoding_progress storage_upload_progress"
        );
        if (!video) throw new Error("Video not found");
        return video;
    }

    // Fetch paginated videos with creator info
    async getVideos(page = 1, limit = 10) {
        const skip = (page - 1) * limit;

        const videos = await Video.find({ status: "ready" })
            .populate("user") // only fetch name + avatar from user
            .sort({ createdAt: -1 }) // newest first
            .skip(skip)
            .limit(limit)
            .lean();

        const total = await Video.countDocuments();

        return {
            page,
            limit,
            total,
            videos,
        };
    }
}
