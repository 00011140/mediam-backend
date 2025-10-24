import express from "express";
import PlaylistController from "../controllers/playlist_controller.js";
import { authMiddleware } from "../middleware/auth.js"; // your JWT auth middleware

export default () => {
    const router = express.Router();
    const playlistController = new PlaylistController();

    // Protect this route: only logged-in creators can create
    router.post("/", authMiddleware, playlistController.create);
    router.delete("/:id/delete", authMiddleware, playlistController.delete);

    // Public routes
    router.get("/:id", playlistController.getById);
    router.get("/user/:id/playlists", playlistController.getByUser);

    // Manage videos in playlist
    router.post("/:id/add-video", authMiddleware, playlistController.addVideo);
    router.post("/:id/remove-video", authMiddleware, playlistController.removeVideo);
    return router;
};