import mongoose, { Schema, Document } from "mongoose";

export interface IPlaylist extends Document {
    title: string;
    price: number;
    description?: string;
    user: mongoose.Types.ObjectId; // creator who owns the playlist
    videos: mongoose.Types.ObjectId[]; // list of video IDs
    createdAt: Date;
    updatedAt: Date;
}

const PlaylistSchema = new Schema<IPlaylist>(
    {
        title: { type: String, required: true },
        price: { type: Number },
        description: { type: String },
        user: { type: Schema.Types.ObjectId, ref: "User", required: true },
        videos: [{ type: Schema.Types.ObjectId, ref: "Video" }],
    },
    { timestamps: true }
);

export default mongoose.model<IPlaylist>("Playlist", PlaylistSchema);
