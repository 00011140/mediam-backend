// models/Video.ts
import mongoose, { Document, Schema, Types } from "mongoose";
export * from "./User.js";

export interface IVideo extends Document {
    title: string;
    filename: string;
    status: "queued" | "processing" | "ready" | "failed";
    hlsUrl?: string;
    upload_progress: number;
    transcoding_progress: number;
    storage_upload_progress: number;
    createdAt: Date;
    user: Types.ObjectId; // 👈 link to User
    thumbnailUrl?: string; // NEW: video thumbnail
    views: number;         // NEW: views counter
    width: Number,   // 👈 add this
    height: Number,  // 👈 add this
    aspectRatio: Number,  // 👈 add this
    isVertical: Boolean,  // 👈 add this
    duration: Number,  // 👈 add this
    price: Number,  // 👈 add this
}

// This adds the _id field type
export interface IVideoDocument extends IVideo, Document {
    _id: Types.ObjectId;
}

const VideoSchema = new Schema<IVideoDocument>(
    {
        title: { type: String, required: true },
        filename: { type: String, required: true },
        status: {
            type: String,
            enum: ["queued", "processing", "ready", "failed"],
            default: "queued",
        },
        hlsUrl: { type: String },
        upload_progress: { type: Number, default: 0 },
        transcoding_progress: { type: Number, default: 0 },
        storage_upload_progress: { type: Number, default: 0 },
        // 🔗 reference to user (creator)
        user: { type: Schema.Types.ObjectId, ref: "User", required: true },
        thumbnailUrl: { type: String }, // optional, can be generated from FFmpeg
        views: { type: Number, default: 0 }, // start at 0
        width: { type: Number, default: 16 },   // 👈 add this
        height: { type: Number, default: 9 },  // 👈 add this
        aspectRatio: { type: Number, default: 16 / 9 },  // 👈 add this
        isVertical: { type: Boolean, default: false },  // 👈 add this
        duration: { type: Number, default: 0 },  // 👈 add this
        price: { type: Number, required: true },  // 👈 add this
    },
    { timestamps: { createdAt: true, updatedAt: true } }
);

export default mongoose.model<IVideoDocument>("Video", VideoSchema);
