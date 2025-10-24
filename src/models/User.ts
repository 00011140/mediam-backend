// models/User.ts
import bcrypt from "bcryptjs";
import mongoose, { Document, Schema } from "mongoose";

export interface IUser extends Document {
    phoneNumber: number;
    password: string;
    role: "user" | "creator_pending" | "creator" | "admin";
    displayName?: string;
    channelName: string;
    bio?: string;
    avatarUrl?: string;
    bannerUrl?: string;
    payoutAccountId?: string; // Stripe/PayPal account ID
    createdAt: Date;
    updatedAt: Date;
    comparePassword(password: string): Promise<boolean>;
}

// 

const UserSchema = new Schema<IUser>(
    {
        phoneNumber: { type: Number, required: true, unique: true },
        password: { type: String, required: true }, // 🔒 should be hashed
        role: { type: String, enum: ["user", "creator_pending", "creator", "admin"], default: "user" },
        // Creator-only fields
        displayName: { type: String },
        channelName: { type: String },
        bio: { type: String },
        avatarUrl: { type: String },
        bannerUrl: { type: String },
        payoutAccountId: { type: String },
    },
    { timestamps: true } // adds createdAt + updatedAt
);

// Compare password
UserSchema.methods.comparePassword = function (password: string) {
    return bcrypt.compare(password, this.password);
};

export const User = mongoose.model<IUser>("User", UserSchema);
