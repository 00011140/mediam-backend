// routes/auth.ts
import express from "express";
import { ChannelController } from "../controllers/channel_controller.js";


export default () => {
    const router = express.Router();

    router.get("/:id", ChannelController.getChannelInfo);

    return router;
};