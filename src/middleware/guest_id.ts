import crypto from "crypto";

export function getGuestId(req: any): string {
    const ip = req.ip || req.connection.remoteAddress || "unknown";
    const ua = req.headers["user-agent"] || "unknown";

    // Hash to avoid storing raw IP/UA
    return crypto.createHash("sha256").update(ip + ua).digest("hex");
}
