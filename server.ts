import "dotenv/config";
import express, { type Response } from "express";
import cookies from "cookie-parser";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { randomBytes, createHash } from "node:crypto";
import { PrismaClient, Prisma } from "@prisma/client";
import multer from "multer";
import { mail, deliver } from "./mail";
import { randomInt, createHmac } from "node:crypto";
import { z } from "zod";
import { schema } from "./model";
import { personalCatalog, queueRanges } from "./imported-ranges";
import * as storage from "./storage";
import { visionConfigured, visionRoute } from "./vision";
import { administration, passwordSchema, testFields } from "./admin-api";
import { testKey } from "./test-names";
import { profiles } from "./profile-api";
import { readFile, unlink } from "node:fs/promises";
const db = new PrismaClient(),
  app = express(),
  api = express.Router();
const secret = process.env.JWT_SECRET!;
if (!secret || secret.length < 32) throw Error("Run node setup.cjs first");
const opts = {
  httpOnly: true,
  sameSite: "strict" as const,
  secure: process.env.SECURE_COOKIES === "true",
  path: "/api",
};
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const month = 30 * 86400000;
async function issue(res: Response, userId: string, authVersion: number) {
  const token = randomBytes(40).toString("hex"),
    sid = hash(token);
  await db.session.create({
    data: {
      hash: sid,
      userId,
      authVersion,
      expires: new Date(Date.now() + month),
    },
  });
  res.cookie("refresh", token, { ...opts, maxAge: month });
  res
    .cookie("access", jwt.sign({ sid }, secret, { expiresIn: "15m" }), {
      ...opts,
      maxAge: 900000,
    })
    .json({ ok: true });
}
app.use("/api", api);
api.use(cookies(), express.json(), (req, res, next) => {
  res.set("Cache-Control", "no-store");
  if (req.method !== "GET" && req.get("X-Care") !== "1")
    return void res.sendStatus(403);
  next();
});
const credentials = z.object({
  email: z.email().toLowerCase(),
  password: passwordSchema,
});
api.post("/register", async (req, res) => {
  const { email, password, name } = credentials
    .extend({ name: z.string().trim().min(1).max(60) })
    .parse(req.body);
  const user = await db.user.create({
    data: { email, name, password: await bcrypt.hash(password, 12) },
  });
  await issue(res, user.id, user.authVersion);
});
api.post("/login", async (req, res) => {
  const { email, password } = credentials.parse(req.body);
  const u = await db.user.findUnique({ where: { email } });
  if (
    !u ||
    !(await bcrypt.compare(password, u.password)) ||
    (req.body.admin === true && u.role !== "ADMIN")
  )
    return void res.status(401).send("Check email and password.");
  await issue(res, u.id, u.authVersion);
});
api.post("/refresh", async (req, res) => {
  const sid = hash(req.cookies.refresh || "");
  const old = await db.session.delete({ where: { hash: sid } }).catch((e) => {
    if (e.code !== "P2025") throw e;
    return null;
  });
  if (!old || old.expires.getTime() <= Date.now())
    return void res.sendStatus(401);
  await issue(res, old.userId, old.authVersion);
});
api.post("/logout", async (req, res) => {
  await db.session.deleteMany({
    where: { hash: hash(req.cookies.refresh || "") },
  });
  res.clearCookie("access", opts).clearCookie("refresh", opts).sendStatus(204);
});
api.use(async (req, res, next) => {
  let sid: string;
  try {
    sid = (jwt.verify(req.cookies.access, secret) as jwt.JwtPayload).sid;
  } catch {
    return void res.sendStatus(401);
  }
  const session = await db.session.findUnique({
    where: { hash: sid },
    include: { user: true },
  });
  if (
    !session ||
    session.authVersion !== session.user.authVersion ||
    session.expires.getTime() <= Date.now()
  )
    return void res.sendStatus(401);
  res.locals.user = session.user;
  if (
    session.user.mustChangePassword &&
    req.path !== "/password" &&
    req.path !== "/home"
  )
    return void res.sendStatus(403);
  next();
});
api.post("/password", async (req, res) => {
  const { current, password } = z
    .object({ current: passwordSchema, password: passwordSchema })
    .parse(req.body);
  const u = res.locals.user;
  if (current === password || !(await bcrypt.compare(current, u.password)))
    return void res
      .status(400)
      .send("Check your current password and choose a different password.");
  const updated = await db.user.update({
    where: { id: u.id, authVersion: u.authVersion },
    data: {
      password: await bcrypt.hash(password, 12),
      authVersion: { increment: 1 },
      mustChangePassword: false,
      sessions: { deleteMany: {} },
    },
  });
  if (u.role === "ADMIN" && u.mustChangePassword) {
    const path = ".env.admin-login";
    const file = await readFile(path, "utf8").catch(() => "");
    if (file.endsWith("Account " + u.id + "\n"))
      await unlink(path).catch(() =>
        console.error("Remove the expired admin login file."),
      );
  }
  await issue(res, u.id, updated.authVersion);
});
api.use("/admin", administration(db));
api.use((req, res, next) => {
  if (
    req.method !== "GET" &&
    req.path !== "/seen" &&
    res.locals.user.role !== "MEMBER"
  )
    return void res.sendStatus(403);
  next();
});
api.use("/profile", profiles(db));
api.get("/home", async (req, res) => {
  const { id, name, email, role } = res.locals.user;
  if (res.locals.user.mustChangePassword || role === "ADMIN")
    return void res.json({
      id,
      name,
      email,
      role,
      mustChangePassword: res.locals.user.mustChangePassword,
      records: [],
      notices: [],
    });
  const where = { userId: id };
  const records = await db.record.findMany({
    where,
    orderBy: [{ date: "desc" }, { created: "desc" }],
    omit: { fileKey: true, userId: true },
    include: {
      attachments: {
        select: { id: true, fileName: true },
        orderBy: { created: "asc" },
      },
    },
  });
  const notices = await db.notice.findMany({
    where,
    orderBy: { created: "desc" },
    take: 30,
  });
  const { emailAlerts, verifyUntil } = res.locals.user;
  const tests = await db.labTest.findMany({
    orderBy: { name: "asc" },
    include: {
      group: { select: { id: true, name: true, translatedName: true } },
    },
  });
  const personal = await db.pendingTest.findMany({
    where,
    omit: { userId: true },
  });
  res.json({
    name,
    email,
    role,
    records,
    tests: personalCatalog(tests, personal),
    urineTests: await db.urineTest.findMany(),
    notices,
    emailAlerts,
    mailConfigured: !!mail,
    storageMode: storage.mode,
    visionConfigured: visionConfigured && role === "MEMBER",
    pending: !!verifyUntil && verifyUntil > new Date(),
  });
});
api.post("/pending-tests", async (req, res) => {
  const data = testFields.parse(req.body);
  const userId = res.locals.user.id;
  const key = testKey(data.name, data.unit);
  const available = [
    ...(await db.labTest.findMany()),
    ...(await db.pendingTest.findMany({
      where: { userId },
      omit: { userId: true },
    })),
  ];
  const existing = available.find(
    (test) => testKey(test.name, test.unit) === key,
  );
  if (existing) return void res.json(existing);
  res.status(201).json(
    await db.pendingTest.create({
      data: { ...data, userId },
      omit: { userId: true },
    }),
  );
});
api.post("/seen", async (req, res) => {
  await db.notice.updateMany({
    where: { userId: res.locals.user.id },
    data: { seen: true },
  });
  res.sendStatus(204);
});
const digest = (id: string, code: string) =>
  createHmac("sha256", secret)
    .update(id + ":" + code)
    .digest("hex");
api.post("/email/request", async (req, res) => {
  if (!mail) return void res.status(503).send("Email is not configured.");
  const { id, email } = res.locals.user;
  const code = String(randomInt(100000, 1000000));
  const verifyHash = digest(id, code);
  const update = await db.user.updateMany({
    where: {
      id,
      emailAlerts: false,
      OR: [
        { verifyUntil: null },
        { verifyUntil: { lte: new Date(Date.now() + 540000) } },
      ],
    },
    data: {
      verifyHash,
      verifyAttempts: 0,
      verifyUntil: new Date(Date.now() + 600000),
    },
  });
  if (!update.count)
    return void res
      .status(429)
      .send("Wait one minute before requesting another code.");
  try {
    await deliver(email, req.get("X-Language"), code);
  } catch {
    await db.user.updateMany({
      where: { id, verifyHash },
      data: { verifyHash: null, verifyUntil: null },
    });
    return void res.status(502).send("Email delivery failed.");
  }
  res.sendStatus(204);
});
api.post("/email/confirm", async (req, res) => {
  const { id } = res.locals.user;
  const code = z
    .string()
    .regex(/^\d{6}$/)
    .parse(req.body.code);
  const where = {
    id,
    verifyUntil: { gt: new Date() },
    verifyAttempts: { lt: 5 },
  };
  const ok = await db.user.updateMany({
    where: { ...where, verifyHash: digest(id, code) },
    data: { emailAlerts: true, verifyHash: null, verifyUntil: null },
  });
  if (!ok.count) {
    await db.user.updateMany({
      where,
      data: { verifyAttempts: { increment: 1 } },
    });
    return void res.status(400).send("Invalid or expired code.");
  }
  res.sendStatus(204);
});
api.post("/email/disable", async (req, res) => {
  await db.user.update({
    where: { id: res.locals.user.id },
    data: { emailAlerts: false, verifyHash: null, verifyUntil: null },
  });
  res.sendStatus(204);
});
const upload = multer({
  limits: { fileSize: 25 * 1024 * 1024, fields: 1, files: 1 },
});
api.post(
  "/capture",
  multer({
    limits: { fileSize: 25 * 1024 * 1024, files: 1, fields: 2, fieldSize: 32 },
  }).single("file"),
  visionRoute,
);
api.post("/records", upload.single("file"), async (req, res) => {
  const raw = JSON.parse(req.body.record);
  const entry = schema.parse(raw);
  const { id: userId, email } = res.locals.user;
  const f = req.file;
  if (
    f &&
    !/^(application\/pdf$|image\/(png|jpeg|webp|gif)$|video\/(mp4|quicktime|webm)$|audio\/(mpeg|wav|x-wav|mp4|webm|ogg)$)/.test(
      f.mimetype,
    )
  )
    return void res.status(400).send("Unsupported file format.");
  const fileKey = f ? await storage.save(f.buffer) : null;
  const data = {
    ...entry,
    userId,
    fileKey,
    fileName: f
      ? Buffer.from(f.originalname, "latin1").toString("utf8")
      : undefined,
  };
  try {
    await db.$transaction(async (tx) => {
      await tx.record.create({ data });
      if (f)
        await queueRanges(
          tx,
          userId,
          entry.details.results,
          raw.importedRanges,
        );
      await tx.notice.create({
        data: { userId, message: entry.kind + " saved · " + entry.title },
      });
    });
  } catch (error) {
    if (fileKey) await storage.remove(fileKey);
    throw error;
  }
  if (mail && res.locals.user.emailAlerts)
    void deliver(email, req.get("X-Language"))
      .catch(async () => {
        await db.notice.create({
          data: { userId, message: "Email delivery failed." },
        });
      })
      .catch(() => console.error("Failed to record notification error"));
  res.sendStatus(201);
});
api.patch("/records/:id", upload.single("file"), async (req, res) => {
  const userId = res.locals.user.id;
  const raw = JSON.parse(req.body.record);
  const entry = schema.parse(raw);
  const revision = z.number().int().nonnegative().parse(raw.revision);
  const where = {
    id: z.string().parse(req.params.id),
    userId,
    kind: entry.kind,
  };
  if (!(await db.record.findFirst({ where, select: { id: true } })))
    return void res.sendStatus(404);
  const f = req.file;
  if (f && !/^(application\/pdf|image\/(png|jpeg|webp|gif))$/.test(f.mimetype))
    return void res.status(400).send("Unsupported file format.");
  const fileKey = f ? await storage.save(f.buffer) : null;
  try {
    await db.$transaction(async (tx) => {
      await tx.record.update({
        where: { ...where, revision },
        data: {
          ...entry,
          revision: { increment: 1 },
          attachments:
            f && fileKey
              ? {
                  create: {
                    fileKey,
                    fileName: Buffer.from(f.originalname, "latin1").toString(
                      "utf8",
                    ),
                  },
                }
              : undefined,
        },
      });
      if (f)
        await queueRanges(
          tx,
          userId,
          entry.details.results,
          raw.importedRanges,
        );
    });
  } catch (error) {
    if (fileKey) await storage.remove(fileKey);
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    )
      return void res
        .status(409)
        .send("This record changed. Reload before editing again.");
    throw error;
  }
  res.sendStatus(204);
});
api.get("/files/:id{/:attachment}", async (req, res) => {
  const attachment = req.params.attachment;
  if (attachment) {
    const a = await db.attachment.findFirst({
      where: {
        id: attachment,
        recordId: req.params.id,
        record: { userId: res.locals.user.id },
      },
    });
    if (!a) return void res.sendStatus(404);
    return void res
      .attachment(a.fileName)
      .type("application/octet-stream")
      .set("X-Content-Type-Options", "nosniff")
      .send(await storage.retrieve(a.fileKey));
  }
  const r = await db.record.findFirst({
    where: { id: req.params.id, userId: res.locals.user.id },
  });
  if (!r?.fileKey) return void res.sendStatus(404);
  res
    .attachment(r.fileName!)
    .type("application/octet-stream")
    .set("X-Content-Type-Options", "nosniff")
    .send(await storage.retrieve(r.fileKey));
});
api.delete("/records/:id", async (req, res) => {
  const record = await db.record.findUnique({
    where: { id: req.params.id, userId: res.locals.user.id },
    include: { attachments: true },
  });
  if (!record) return void res.sendStatus(404);
  if (record.fileKey) await storage.remove(record.fileKey);
  for (const a of record.attachments) await storage.remove(a.fileKey);
  await db.record.delete({ where: { id: record.id } });
  res.sendStatus(204);
});
api.use((_req, res) => {
  res.sendStatus(404);
});
app.use(((e, req, res, _next) => {
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2025")
    return res.sendStatus(404);
  if (
    e instanceof Prisma.PrismaClientKnownRequestError &&
    e.code === "P2003" &&
    req.path.includes("/admin/tests")
  )
    return res
      .status(409)
      .send("This group no longer exists. Refresh and try again.");
  if (
    e instanceof Prisma.PrismaClientKnownRequestError &&
    e.code === "P2002" &&
    req.path.includes("/admin/test-groups")
  )
    return res.status(409).send("This group already exists.");
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")
    return res
      .status(409)
      .send(
        req.path.includes("/admin/tests")
          ? "This test and unit already exist."
          : "Email already registered.",
      );
  if (e instanceof multer.MulterError)
    return res.status(400).send("Choose one file up to 25 MB.");
  if (
    (e instanceof z.ZodError && req.path.includes("/admin/users")) ||
    (e instanceof z.ZodError && req.path.endsWith("/password"))
  )
    return res.status(400).send("Check the name, email and password length.");
  if (e instanceof z.ZodError || e instanceof SyntaxError)
    return res.status(400).send("Check your entries and reference ranges.");
  res.status(500).send("Request failed. Please try again.");
}) as express.ErrorRequestHandler);
const prod = process.argv.includes("--production");
if (prod) {
  app.use(express.static("dist"));
  app.get("/{*path}", (_req, res) =>
    res.sendFile("dist/index.html", { root: process.cwd() }),
  );
} else {
  const vite = await import("vite");
  app.use(
    (await vite.createServer({ server: { middlewareMode: true, hmr: false } }))
      .middlewares,
  );
}
app.listen(
  Number(process.env.PORT || 4173),
  process.env.HOST || "127.0.0.1",
  () => console.log("Care app ready"),
);
