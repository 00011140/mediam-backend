import { Request, Response } from "express";
import Playlist from "../models/Playlist.js";
import Video from "../models/Video.js";

export default class PlaylistController {
    // POST /playlists
    async create(req: Request, res: Response) {
        try {
            const { title, price, description, videos } = req.body;
            const userId = (req as any).user.id; // from JWT middleware

            // Validate videos if provided
            if (videos && videos.length > 0) {
                const validVideos = await Video.find({ _id: { $in: videos }, user: userId });
                if (validVideos.length !== videos.length) {
                    return res.status(400).json({ success: false, error: "Some videos are invalid or not owned by you" });
                }
            }

            const playlist = await Playlist.create({
                title,
                price,
                description,
                user: userId,
                videos: videos || [],
            });

            res.json({ success: true, playlist });
        } catch (err) {
            console.error(err);
            res.status(500).json({ success: false, error: "Failed to create playlist" });
        }
    }

    async delete(req: Request, res: Response) {
        try {
            const { id } = req.params; // playlist ID
            const userId = (req as any).user.id; // from JWT middleware

            // Find playlist
            const playlist = await Playlist.findById(id);
            if (!playlist) {
                return res.status(404).json({ success: false, error: "Playlist not found" });
            }

            // Check ownership
            if (playlist.user.toString() !== userId) {
                return res.status(403).json({ success: false, error: "Not authorized to delete this playlist" });
            }

            await playlist.deleteOne();

            res.json({ success: true, message: "Playlist deleted successfully" });
        } catch (err) {
            console.error(err);
            res.status(500).json({ success: false, error: "Failed to delete playlist" });
        }
    }


    // GET /playlists/:id
    async getById(req: Request, res: Response) {
        try {
            const { id } = req.params;

            const playlist = await Playlist.findById(id)
                .populate("user", "username avatar") // channel info
                .populate("videos", "title thumbnailUrl views duration createdAt"); // minimal video info

            if (!playlist) {
                return res.status(404).json({ success: false, error: "Playlist not found" });
            }

            res.json({ success: true, playlist });
        } catch (err) {
            console.error(err);
            res.status(500).json({ success: false, error: "Failed to fetch playlist" });
        }
    }

    // GET /users/:id/playlists
    async getByUser(req: Request, res: Response) {
        try {
            const { id } = req.params;

            const playlists = await Playlist.find({ user: id })
                .sort({ createdAt: -1 })
                .populate("videos");

            res.json({ success: true, playlists });
        } catch (err) {
            console.error(err);
            res.status(500).json({ success: false, error: "Failed to fetch user playlists" });
        }
    }

    // POST /playlists/:id/add-video
    async addVideo(req: Request, res: Response) {
        try {
            const { id } = req.params;
            const { videoId } = req.body;
            const userId = (req as any).user.id;

            const playlist = await Playlist.findById(id);
            if (!playlist) {
                return res.status(404).json({ success: false, error: "Playlist not found" });
            }

            // ensure playlist belongs to this user
            if (playlist.user.toString() !== userId) {
                return res.status(403).json({ success: false, error: "Not your playlist" });
            }

            // check video ownership
            const video = await Video.findOne({ _id: videoId, user: userId });
            if (!video) {
                return res.status(404).json({ success: false, error: "Video not found or not yours" });
            }

            if (!playlist.videos.includes(videoId)) {
                playlist.videos.push(videoId);
                await playlist.save();
            }

            res.json({ success: true, playlist });
        } catch (err) {
            console.error(err);
            res.status(500).json({ success: false, error: "Failed to add video to playlist" });
        }
    }

    // POST /playlists/:id/remove-video
    async removeVideo(req: Request, res: Response) {
        try {
            const { id } = req.params;
            const { videoId } = req.body;
            const userId = (req as any).user.id;

            const playlist = await Playlist.findById(id);
            if (!playlist) {
                return res.status(404).json({ success: false, error: "Playlist not found" });
            }

            if (playlist.user.toString() !== userId) {
                return res.status(403).json({ success: false, error: "Not your playlist" });
            }

            playlist.videos = playlist.videos.filter(
                (vid) => vid.toString() !== videoId
            );
            await playlist.save();

            res.json({ success: true, playlist });
        } catch (err) {
            console.error(err);
            res.status(500).json({ success: false, error: "Failed to remove video from playlist" });
        }
    }
}