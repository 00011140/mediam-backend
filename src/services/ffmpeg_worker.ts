import { spawn } from "child_process";
import path from "path";
import fs from "fs";
import { StorageService } from "./storage_service.js";
import ffmpegInstaller from "@ffmpeg-installer/ffmpeg";
import os from "os";
import { VideoService } from "./video_service.js";
import Video from "../models/Video.js";

export class FFmpegWorker {
    private videoService: VideoService;
    private storage: StorageService;

    constructor(videoService: VideoService) {
        this.videoService = videoService;
        this.storage = new StorageService();
    }

    async processVideo(videoId: string, inputFile: string, thumbnail: Express.Multer.File) {
        const outputDir = this.createOutputDir(videoId);

        try {
            console.log(`🎬 Starting video processing for video ${videoId}`);

            // 1️⃣ Extract dimensions before transcoding
            const { width, height, aspectRatio, duration } = await this.getVideoDimensions(inputFile);
            await Video.findByIdAndUpdate(videoId, { width, height, duration, aspectRatio: aspectRatio, isVertical: (width / height) <= 1 });
            console.log(`📐 Dimensions detected: ${width}x${height}`);

            // Step 1: Upload progress (optional: for large initial upload)
            await this.updateProgress(videoId, "upload_progress", 100);
            await this.updateStatus(videoId, "processing");

            // ✅ Generate thumbnail first
            if (thumbnail != null) {
                const thumbnailKey = `${videoId}/thumbnail.jpg`;
                await this.storage.uploadFile(thumbnail.path, thumbnailKey);
                const thumbnailUrl = await this.storage.getSignedThumbnailUrl(videoId);
                // Save thumbnail URL to DB
                await Video.findByIdAndUpdate(videoId, { thumbnailUrl });
            } else {
                const thumbnailPath = await this.generateThumbnail(videoId, inputFile, outputDir);
                const thumbnailKey = `${videoId}/thumbnail.jpg`;
                await this.storage.uploadFile(thumbnailPath, thumbnailKey);
                const thumbnailUrl = await this.storage.getSignedThumbnailUrl(videoId);

                // Save thumbnail URL to DB
                await Video.findByIdAndUpdate(videoId, { thumbnailUrl });
            }

            // Step 2: Transcoding HLS
            await this.runFFmpegWithProgress(videoId, inputFile, outputDir);

            // Step 3: Upload HLS files to storage
            await this.uploadHLSFiles(videoId, outputDir);

            // Step 4: Finalize
            await this.updateStatus(videoId, "ready");
            console.log(`✅ Video ${videoId} is ready!`);
        } catch (error) {
            console.error(`❌ Video ${videoId} processing failed:`, error);
            await this.updateStatus(videoId, "failed");
            throw error;
        } finally {
            this.cleanupDir(outputDir, videoId);
        }
    }

    // ---------------- Helpers ---------------- //

    private async getVideoDimensions(filePath: string): Promise<{
        width: number;
        height: number;
        aspectRatio: number;
        rotation: number;
        duration: number;

    }> {
        return new Promise((resolve, reject) => {
            const ffprobe = spawn("ffprobe", [
                "-v", "error",
                "-select_streams", "v:0",
                "-show_streams",
                "-of", "json",
                filePath,
            ]);

            let stdout = "";
            let stderr = "";

            ffprobe.stdout.on("data", (data) => (stdout += data.toString()));
            ffprobe.stderr.on("data", (data) => (stderr += data.toString()));

            ffprobe.on("close", (code) => {
                // prefer stdout for JSON; stderr may contain warnings
                const jsonStr = stdout.trim() || stderr.trim();
                if (!jsonStr) return reject(new Error("ffprobe produced no output"));

                let json: any;
                try {
                    json = JSON.parse(jsonStr);
                } catch (err) {
                    // helpful debug output
                    console.error("Failed to parse ffprobe JSON. stdout:", stdout);
                    console.error("stderr:", stderr);
                    return reject(new Error("Failed to parse ffprobe output"));
                }

                const stream = Array.isArray(json.streams) ? json.streams[0] : undefined;
                if (!stream) return reject(new Error("No video stream found in ffprobe output"));

                // coded values (fallbacks)
                let width = Number(stream.width ?? stream.coded_width ?? 0);
                let height = Number(stream.height ?? stream.coded_height ?? 0);

                // try to handle sample_aspect_ratio / display_aspect_ratio if present (optional)
                // stream.sample_aspect_ratio might be like "1:1" or "0:1" etc.
                if (stream.sample_aspect_ratio && stream.sample_aspect_ratio !== "0:1") {
                    try {
                        const [sarN, sarD] = (stream.sample_aspect_ratio as string).split(":").map(Number);
                        if (sarN && sarD) {
                            // adjust effective display width (only if SAR is meaningful)
                            width = Math.round(width * (sarN / sarD));
                        }
                    } catch (_) { /* ignore parse errors here */ }
                }

                // rotation: check tags.rotate and side_data_list[*].rotation
                let rotation = 0;
                if (stream.tags && stream.tags.rotate !== undefined) {
                    rotation = Number(stream.tags.rotate);
                } else if (Array.isArray(stream.side_data_list)) {
                    for (const sd of stream.side_data_list) {
                        if (sd.rotation !== undefined) {
                            rotation = Number(sd.rotation);
                            break;
                        }
                        // some ffprobe outputs might use different fields, try common ones
                        if (sd.rotation_degrees !== undefined) {
                            rotation = Number(sd.rotation_degrees);
                            break;
                        }
                    }
                }

                // Normalize rotation to 0..359
                rotation = Number(rotation) || 0;
                rotation = ((rotation % 360) + 360) % 360;

                // If rotated 90 or 270 degrees, swap width/height for display dimensions
                if (rotation === 90 || rotation === 270) {
                    [width, height] = [height, width];
                }

                if (!Number.isFinite(width) || !Number.isFinite(height) || height === 0) {
                    return reject(new Error("Invalid width/height from ffprobe"));
                }

                const aspectRatio = width / height;
                const duration = parseFloat(stream.duration);
                resolve({ width, height, aspectRatio, rotation, duration });
            });
        });
    }

    private getAspectRatio(width: number, height: number) {
        // Decide aspect ratio target
        const aspectRatio = width / height;
        let targetW: number;
        let targetH: number;

        if (aspectRatio >= 1) {
            // Landscape → force 16:9 (1280x720)
            targetW = 16;
            targetH = 9;
        } else {
            // Portrait → force 3:4 (720x960)
            targetW = 9;
            targetH = 16;
        }

        return targetW / targetH;
    }

    private async generateThumbnail(videoId: string, inputFile: string, outputDir: string): Promise<string> {
        const thumbnailPath = path.join(outputDir, "thumbnail.jpg");

        return new Promise((resolve, reject) => {
            const args = [
                "-ss", "00:00:05", // seek to 5 seconds
                "-i", inputFile,
                "-frames:v", "1",  // capture 1 frame
                "-q:v", "2",       // quality (lower is better, 2 is good)
                thumbnailPath
            ];

            const ffmpeg = spawn(ffmpegInstaller.path, args);

            ffmpeg.on("close", (code) => {
                if (code === 0) {
                    resolve(thumbnailPath);
                } else {
                    reject(new Error(`FFmpeg thumbnail generation failed with code ${code}`));
                }
            });
        });
    }

    private createOutputDir(videoId: string) {
        const outputDir = path.join(os.tmpdir(), `video-${videoId}`);
        if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });
        return outputDir;
    }

    private async updateStatus(videoId: string, status: string) {
        await Video.findByIdAndUpdate(videoId, { status });
    }

    private async updateProgress(videoId: string, column: string, value: number) {
        await Video.findByIdAndUpdate(videoId, { [column]: value });
    }

    private runFFmpegWithProgress(videoId: string, inputFile: string, outputDir: string) {
        const outputPattern = path.join(outputDir, "output_%v.m3u8");
        const args = this.buildFFmpegArgs(inputFile, outputPattern);

        return new Promise<void>((resolve, reject) => {
            const ffmpeg = spawn(ffmpegInstaller.path, args);

            let totalDurationMs: number | null = null;

            // Parse FFmpeg stderr to get total duration
            ffmpeg.stderr.on("data", (data) => {
                const text = data.toString();
                // Extract total duration from FFmpeg output
                if (!totalDurationMs) {
                    const match = text.match(/Duration: (\d+):(\d+):(\d+\.\d+)/);
                    if (match) {
                        const hours = parseInt(match[1]);
                        const minutes = parseInt(match[2]);
                        const seconds = parseFloat(match[3]);
                        totalDurationMs = Math.round((hours * 3600 + minutes * 60 + seconds) * 1000);
                    }
                }

                // Extract current processed time
                const timeMatch = text.match(/time=(\d+):(\d+):(\d+\.\d+)/);
                if (timeMatch && totalDurationMs) {
                    const hours = parseInt(timeMatch[1]);
                    const minutes = parseInt(timeMatch[2]);
                    const seconds = parseFloat(timeMatch[3]);
                    const currentMs = Math.round((hours * 3600 + minutes * 60 + seconds) * 1000);
                    const percent = Math.min(Math.round((currentMs / totalDurationMs) * 100), 100);
                    this.updateProgress(videoId, "transcoding_progress", percent);
                }
            });

            ffmpeg.stdout.on("data", (data) => console.log(`ffmpeg: ${data}`));
            ffmpeg.on("close", (code) => {
                if (code === 0) {
                    this.updateProgress(videoId, "transcoding_progress", 100);
                    resolve();
                } else {
                    reject(new Error(`FFmpeg exited with code ${code}`));
                }
            });
        });
    }

    private async uploadHLSFiles(videoId: string, outputDir: string) {
        const files = fs.readdirSync(outputDir);
        const totalFiles = files.length;

        for (let i = 0; i < totalFiles; i++) {
            const filePath = path.join(outputDir, files[i]);
            await this.storage.uploadFile(filePath, `${videoId}/${files[i]}`);
            const percent = Math.round(((i + 1) / totalFiles) * 100);
            await this.updateProgress(videoId, "storage_upload_progress", percent);
        }
    }



    private buildFFmpegArgs(inputFile: string, outputPattern: string) {
        return [
            "-i", inputFile,
            "-filter_complex",
            `[0:v]split=4[v0][v1][v2][v3]; \
[v0]scale=w=256:h=144[v0out]; \
[v1]scale=w=640:h=360[v1out]; \
[v2]scale=w=1280:h=720[v2out]; \
[v3]scale=w=1920:h=1080[v3out]`,
            "-map", "[v0out]", "-b:v:0", "300k", "-map", "0:a", "-b:a:0", "64k",
            "-map", "[v1out]", "-b:v:1", "800k", "-map", "0:a", "-b:a:1", "128k",
            "-map", "[v2out]", "-b:v:2", "2500k", "-map", "0:a", "-b:a:2", "192k",
            "-map", "[v3out]", "-b:v:3", "5000k", "-map", "0:a", "-b:a:3", "256k",
            "-f", "hls",
            "-hls_time", "10",
            "-hls_playlist_type", "vod",
            "-master_pl_name", "master.m3u8",
            "-var_stream_map", "v:0,a:0 v:1,a:1 v:2,a:2 v:3,a:3",
            outputPattern,
        ];
    }

    private cleanupDir(dir: string, videoId: string) {
        try {
            if (fs.existsSync(dir)) {
                fs.rmSync(dir, { recursive: true, force: true });
                console.log(`🗑️ Cleaned up temp folder for video ${videoId}`);
            }
        } catch (error) {
            console.warn(`⚠️ Failed to clean up temp folder: ${error}`);
        }
    }
}
