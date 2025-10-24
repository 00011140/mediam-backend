import mongoose from "mongoose";
import { User } from "../models/User.js"; // adjust path

let defaultUserId: string;

export async function ensureDefaultUser() {
    const existing = await User.findOne({ email: "test@example.com" });
    if (existing) {
        defaultUserId = existing.id;
        return;
    }

    const newUser = await User.create({
        name: "Test User",
        email: "test@example.com",
        password: "dev-only", // ⚠️ never store plain passwords in prod
        role: "creator",
    });

    defaultUserId = newUser.id;
    console.log(`👤 Created default test user: ${defaultUserId}`);
}
