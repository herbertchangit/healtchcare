import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import { Router } from "express";
import { emptyProfile, profileSchema } from "./profile";

export function profiles(db: PrismaClient) {
  const router = Router();
  const key = Buffer.from(process.env.PROFILE_KEY ?? "", "hex");
  router.use((_req, res, next) => {
    if (res.locals.user.role === "ADMIN") return void res.sendStatus(403);
    if (key.length !== 32)
      return void res.status(503).send("Profile storage is not configured.");
    next();
  });
  router.get("/", async (_req, res) => {
    const userId = res.locals.user.id;
    const row = await db.userProfile.findUnique({ where: { userId } });
    if (!row) return void res.json(emptyProfile);
    const bytes = Buffer.from(row.encrypted);
    const decipher = createDecipheriv(
      "aes-256-gcm",
      key,
      bytes.subarray(0, 12),
    );
    decipher.setAAD(Buffer.from(userId));
    decipher.setAuthTag(bytes.subarray(12, 28));
    const plain = Buffer.concat([
      decipher.update(bytes.subarray(28)),
      decipher.final(),
    ]);
    res.json(profileSchema.parse(JSON.parse(plain.toString("utf8"))));
  });
  router.put("/", async (req, res) => {
    const userId = res.locals.user.id;
    const data = profileSchema.safeParse(req.body);
    if (!data.success)
      return void res.status(400).send("Check your profile details.");
    if (data.data.bloodGroup !== "Other") data.data.otherBloodGroup = "";
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", key, iv);
    cipher.setAAD(Buffer.from(userId));
    const body = Buffer.concat([
      cipher.update(JSON.stringify(data.data), "utf8"),
      cipher.final(),
    ]);
    const encrypted = Buffer.concat([iv, cipher.getAuthTag(), body]);
    await db.userProfile.upsert({
      where: { userId },
      create: { userId, encrypted },
      update: { encrypted },
    });
    res.json(data.data);
  });
  return router;
}
