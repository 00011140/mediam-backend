import mongoose, { Schema, Document } from "mongoose";

export interface IVideoView extends Document {
    video: Schema.Types.ObjectId;
    user?: Schema.Types.ObjectId; // logged-in user
    guestId?: string;             // anonymous viewer (IP+UA hash)
    createdAt: Date;
    updatedAt: Date;
}

const VideoViewSchema = new Schema<IVideoView>(
    {
        video: { type: Schema.Types.ObjectId, ref: "Video", required: true },
        user: { type: Schema.Types.ObjectId, ref: "User" },
        guestId: { type: String }, // hashed string
    },
    { timestamps: true }
);

// Ensure uniqueness: one view per user or guest per video
VideoViewSchema.index({ video: 1, user: 1 }, { unique: true, sparse: true });
VideoViewSchema.index({ video: 1, guestId: 1 }, { unique: true, sparse: true });

export default mongoose.model<IVideoView>("VideoView", VideoViewSchema);
