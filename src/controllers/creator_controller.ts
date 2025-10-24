import { Request, Response } from "express";
import { CreatorApplication } from "../models/CreatorApplication.js";
import { User } from "../models/User.js";
import { StorageService } from "../services/storage_service.js";
import bcrypt from "bcryptjs";

export class CreatorController {
  private storage: StorageService;

  constructor(storage: StorageService) {
    this.storage = storage;
  }

  apply = async (req: Request, res: Response) => {
    try {
      // Explicitly cast req.files
      const files = req.files as { [fieldname: string]: Express.Multer.File[] };

      const { channelName, bio, password, phoneNumber } = req.body;
      const bannerImageFile = files?.["bannerImageFile"]?.[0];
      const avatarImageFile = files?.["avatarImageFile"]?.[0];

      let avatarUrl: string | undefined;
      let bannerUrl: string | undefined;

      if (avatarImageFile) {
        const key = `images/${Date.now()}_${avatarImageFile.originalname}`;
        avatarUrl = await this.storage.uploadFile(avatarImageFile.path, key);
      }

      if (bannerImageFile) {
        const key = `images/${Date.now()}_${bannerImageFile.originalname}`;
        bannerUrl = await this.storage.uploadFile(bannerImageFile.path, key);
      }

      // Create user with "creator_pending"
      const hashedPassword = await bcrypt.hash(password, 10);

      const user = new User({
        channelName,
        bio,
        phoneNumber,
        avatarUrl,
        bannerUrl,
        password: hashedPassword,
        role: "creator",
      });

      await user.save();

      res.json({ success: true, user });
    } catch (err) {
      console.error(err);
      res.status(500).json({ success: false, error: "Application failed" });
    }
  };

  review = async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const { status } = req.body;

      const application = await CreatorApplication.findById(id).populate("user");
      if (!application) return res.status(404).json({ error: "Application not found" });

      application.status = status;

      if (status === "approved") {
        // upgrade user role
        const user = await User.findById(application.user);
        if (user) {
          user.role = "creator";
          await user.save();
        }
      } else if (status === "rejected") {
        // delete file from B2
        if (application.certificationUrl) {
          await this.storage.deleteFile(application.certificationUrl);
          application.certificationUrl = undefined;
        }

        // reset user back to normal user
        const user = await User.findById(application.user);
        if (user) {
          user.role = "user";
          await user.save();
        }
      }

      await application.save();

      res.json({ success: true, application });
    } catch (err) {
      console.error(err);
      res.status(500).json({ success: false, error: "Review failed" });
    }
  };
}
