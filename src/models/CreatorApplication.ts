import mongoose, { Schema, Document, Types } from "mongoose";

export interface ICreatorApplication extends Document {
    user: Types.ObjectId; // link to user
    channelName: string;
    bio: string;
    socialMediaLink: string;
    certificationUrl?: string;
    phoneNumber?: number;
    status: "pending" | "approved" | "rejected";
    createdAt: Date;
}

const CreatorApplicationSchema = new Schema<ICreatorApplication>(
    {
        user: { type: Schema.Types.ObjectId, ref: "User", required: true },
        channelName: { type: String, required: true },
        bio: { type: String, required: true },
        socialMediaLink: { type: String, required: false },
        certificationUrl: { type: String, required: false },
        phoneNumber: { type: String, required: true },
        status: { type: String, enum: ["pending", "approved", "rejected"], default: "pending" },
    },
    { timestamps: true }
);

export const CreatorApplication = mongoose.model<ICreatorApplication>(
    "CreatorApplication",
    CreatorApplicationSchema
);
