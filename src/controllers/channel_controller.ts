// controllers/AuthController.ts
import { Request, Response } from "express";
import { User } from "../models/User.js";
import Video from "../models/Video.js";


export class ChannelController {
    // Signup
    static async getChannelInfo(req: Request, res: Response) {
        try {
            const { id } = req.params;

            // Find user (must be a creator)
            const creator = await User.findById(id);
            if (!creator || creator.role !== "creator") {
                return res.status(404).json({ error: "Creator not found" });
            }

            // Find videos uploaded by this creator
            const videos = await Video.find({ user: id }).populate("user")
                .sort({ createdAt: -1 })
            // .select("title thumbnailUrl duration status createdAt");

            res.json({
                success: true,
                creator,
                videos,
            });
        } catch (err) {
            console.error(err);
            res.status(500).json({ error: "Failed to fetch channel" });
        }
    }


}
