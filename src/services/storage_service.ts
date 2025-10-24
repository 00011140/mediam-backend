import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import fs from "fs";
import path from "path";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export class StorageService {
    private s3: S3Client;
    private bucket: string;
    private baseUrl: string;

    constructor() {
        this.s3 = new S3Client({
            region: process.env.B2_REGION!, // e.g. "us-east-005"
            endpoint: process.env.B2_ENDPOINT!, // e.g. "https://s3.us-east-005.backblazeb2.com"
            forcePathStyle: true,
            credentials: {
                accessKeyId: process.env.B2_KEY_ID!,
                secretAccessKey: process.env.B2_APP_KEY!,
            },
        });

        this.bucket = process.env.B2_BUCKET!;
        this.baseUrl = process.env.B2_PUBLIC_URL!; // e.g. https://cdn.mysite.com
    }

    async uploadDir(filePath: string, key: string, file: any, ispublic: Boolean = false): Promise<string> {
        const stream = fs.createReadStream(filePath);

        await this.s3.send(
            new PutObjectCommand({
                Bucket: this.bucket,
                Key: key,
                Body: stream,
                ContentType: file.endsWith(".m3u8")
                    ? "application/vnd.apple.mpegurl"
                    : "video/MP2T",
            })
        );

        console.log(`✅ Uploaded ${key}`);

        // Return URL to master playlist
        return `${this.baseUrl}/${key}/master.m3u8`;
    }

    async getSignedThumbnailUrl(videoId: string, expiresIn = 3600): Promise<string> {
        const key = `${videoId}/thumbnail.jpg`;

        const command = new GetObjectCommand({
            Bucket: this.bucket,
            Key: key,
        });

        return await getSignedUrl(this.s3, command, { expiresIn });
    }

    async deleteFile(key: string): Promise<void> {
        await this.s3.send(
            new DeleteObjectCommand({
                Bucket: this.bucket,
                Key: key,
            })
        );
        console.log(`🗑️ Deleted ${key}`);
    }

    async uploadFile(filePath: string, key: string): Promise<string> {
        console.log("Region:", process.env.B2_REGION);

        const stream = fs.createReadStream(filePath);

        // pick correct Content-Type
        let contentType = "application/octet-stream";
        if (key.endsWith(".m3u8")) {
            contentType = "application/vnd.apple.mpegurl";
        } else if (key.endsWith(".ts")) {
            contentType = "video/MP2T";
        } else if (key.endsWith(".jpg") || key.endsWith(".jpeg")) {
            contentType = "image/jpeg";
        } else if (key.endsWith(".png")) {
            contentType = "image/png";
        }

        await this.s3.send(
            new PutObjectCommand({
                Bucket: this.bucket,
                Key: key,
                Body: stream,
                ContentType: contentType,
            })
        );

        console.log(`✅ Uploaded ${key}`);

        // Instead of always returning master.m3u8, return a signed URL or base URL
        return `${this.baseUrl}/${key}`;
    }

    // 🔹 New: sign individual file (child playlists or .ts segments)
    async getSignedFile(
        videoId: string | number,
        file: string,
        ttlSeconds: number
    ): Promise<string> {
        const key = `${videoId}/${file}`;
        const command = new GetObjectCommand({
            Bucket: this.bucket,
            Key: key,
        });

        return await getSignedUrl(this.s3, command, { expiresIn: ttlSeconds });
    }

    // 🔹 Already exists: sign & rewrite master playlist
    async getSignedPlaylist(
        videoId: string | number,
        ttlSeconds: number
    ): Promise<string> {
        const key = `${videoId}/master.m3u8`;
        const command = new GetObjectCommand({
            Bucket: this.bucket,
            Key: key,
        });

        // Download raw master.m3u8 from B2
        const signedMasterUrl = await getSignedUrl(this.s3, command, {
            expiresIn: ttlSeconds,
        });

        const resp = await fetch(signedMasterUrl);
        const text = await resp.text();

        // Re-write child playlist URLs to go through your Express proxy
        const rewritten = text.replace(
            /(output_\d+\.m3u8)/g,
            (_match, childFile) => `/video/${videoId}/${childFile}`
        );

        return rewritten;
    }
}
