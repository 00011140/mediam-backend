// server.ts
import express from "express";
import { connectDB } from "./utils/db.js";
import uploadRoutes from "./routes/upload.js";
import videoRoutes from "./routes/videos.js";
import authRoutes from "./routes/auth.js";
import channelRoutes from "./routes/channel.js";
import playlistRoutes from "./routes/playlist.js";
import paymeRoutes from "./routes/payme.js";
import "dotenv/config";
import { ensureDefaultUser } from "./utils/helper.js";
import { errorMiddleware } from "./middleware/error_middleware.js";

const app = express();
const PORT = 4000;

async function startServer() {
    await connectDB();
    // ensureDefaultUser();
    app.use(express.json());

    // Routes (no need to pass db)
    app.use("/payme", paymeRoutes());
    app.use("/channel", channelRoutes());
    app.use("/auth", authRoutes());
    app.use("/upload", uploadRoutes());
    app.use("/videos", videoRoutes());
    app.use("/playlist", playlistRoutes());
    app.use(errorMiddleware);

    app.listen(PORT, () => {
        console.log(`🚀 Server running on http://localhost:${PORT}`);
    });
}

startServer();

