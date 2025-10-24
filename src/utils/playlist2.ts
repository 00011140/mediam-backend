import { S3Client, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import NodeCache from "node-cache";
import path from "path";



// Helper: stream -> string
async function streamToString(stream: any): Promise<string> {
    return new Promise((resolve, reject) => {
        const chunks: any[] = [];
        stream.on("data", (chunk: any) => chunks.push(chunk));
        stream.on("end", () => resolve(Buffer.concat(chunks).toString("utf-8")));
        stream.on("error", reject);
    });
}

/**
 * Fetch + rewrite playlist from B2
 */
async function fetchAndRewritePlaylist(videoId: string, file: string, expiresIn: number, s3: S3Client): Promise<string> {
    const bucket = process.env.B2_BUCKET!;
    const key = `${videoId}/${file}`;

    // Fetch playlist
    const playlistCommand = new GetObjectCommand({ Bucket: bucket, Key: key });
    const playlistResponse = await s3.send(playlistCommand);
    const playlistContent = await streamToString(playlistResponse.Body);

    let signedPlaylist = playlistContent;

    // Case 1: Master playlist → rewrite .m3u8 entries to backend URLs
    if (playlistContent.includes(".m3u8") && !playlistContent.includes(".ts")) {
        const matches = playlistContent.match(/[^\r\n]+\.m3u8/g) || [];
        for (const match of matches) {
            const backendUrl = `${process.env.BACKEND_BASE}/videos/${videoId}/playlist/${match.trim()}`;
            signedPlaylist = signedPlaylist.replace(match, backendUrl);
        }
    }

    // Case 2: Variant playlist → rewrite .ts entries to signed B2 URLs
    if (playlistContent.includes(".ts")) {
        const matches = playlistContent.match(/[^\r\n]+\.ts/g) || [];
        for (const match of matches) {
            const segmentKey = path.posix.join(videoId, match.trim());
            const segmentCommand = new GetObjectCommand({ Bucket: bucket, Key: segmentKey });
            const segmentUrl = await getSignedUrl(s3, segmentCommand, { expiresIn });
            signedPlaylist = signedPlaylist.replace(new RegExp(match, "g"), segmentUrl);
        }
    }

    return signedPlaylist;
}

/**
 * Get signed playlist with caching + background refresh
 */
export async function getSignedPlaylist(
    videoId: string,
    file: string,
    expiresIn = 3600
): Promise<string> {
    const cache = new NodeCache();
    const s3 = new S3Client({
        region: process.env.B2_REGION!,
        endpoint: process.env.B2_ENDPOINT!,
        forcePathStyle: true,
        credentials: {
            accessKeyId: process.env.B2_KEY_ID!,
            secretAccessKey: process.env.B2_APP_KEY!,
        },
    });

    const cacheKey = `playlist:${videoId}:${file}`;
    const cached = cache.get<string>(cacheKey);

    if (cached) {
        console.log(`✅ Cache hit for ${cacheKey}`);
        return cached;
    }

    console.log(`⚡ Cache miss for ${cacheKey}, generating...`);

    const playlist = await fetchAndRewritePlaylist(videoId, file, expiresIn, s3);

    // Store in cache
    cache.set(cacheKey, playlist, expiresIn);

    // 🔄 Schedule background refresh at 90% of expiry
    const refreshDelay = Math.floor(expiresIn * 0.9) * 1000; // ms
    setTimeout(async () => {
        try {
            console.log(`♻️ Background refresh for ${cacheKey}`);
            const refreshed = await fetchAndRewritePlaylist(videoId, file, expiresIn, s3);
            cache.set(cacheKey, refreshed, expiresIn);
        } catch (err) {
            console.error(`❌ Background refresh failed for ${cacheKey}`, err);
        }
    }, refreshDelay);

    return playlist;
}
