import { Router } from "express";
import { urineDefinition, urineKeys } from "./urine";
import { scanRoutes } from "./catalog-scan";
import { approveDefinition } from "./imported-ranges";
import { PrismaClient } from "@prisma/client";
import { z } from "zod";
import bcrypt from "bcryptjs";
import * as storage from "./storage";
import { syncCatalog } from "./catalog";
import { assignTestGroups } from "./test-groups";
import { testKey } from "./test-names";
import { bandsSchema, bandLimits } from "./reference";

export const passwordSchema = z
  .string()
  .min(10)
  .max(72)
  .refine((s) => Buffer.byteLength(s) <= 72 && !!s.trim());
const userFields = z.strictObject({
  name: z.string().trim().min(1).max(60),
  email: z.email().toLowerCase(),
  role: z.enum(["MEMBER", "VIEWER", "ADMIN"]),
});
const short = z.string().trim().min(1).max(120);
const groupFields = z
  .strictObject({
    name: short,
    translatedName: z.string().trim().max(120).default(""),
  })
  .transform((data) => ({
    ...data,
    nameKey: data.name
      .normalize("NFKC")
      .trim()
      .replace(/\s+/g, " ")
      .toLowerCase(),
  }));
export const testFields = z
  .strictObject({
    name: short,
    translatedName: short,
    unit: short,
    low: z.number(),
    high: z.number(),
  })
  .refine((d) => d.low <= d.high);
const catalogFields = testFields
  .safeExtend({
    groupId: z.uuid().nullable().optional(),
    bands: bandsSchema.optional(),
  })
  .refine((data) => {
    if (!data.bands?.length) return true;
    if (data.bands.length < 2) return false;
    const { low, high } = bandLimits(data.bands);
    return low === data.low && high === data.high;
  });
const profile = {
  id: true,
  email: true,
  name: true,
  role: true,
  mustChangePassword: true,
};
export function administration(db: PrismaClient) {
  const admin = Router();
  admin.use((_req, res, next) => {
    if (res.locals.user.role !== "ADMIN") return void res.sendStatus(403);
    next();
  });
  scanRoutes(admin, db);
  admin.get("/users", async (_req, res) => {
    res.json(
      await db.user.findMany({ select: profile, orderBy: { name: "asc" } }),
    );
  });
  admin.post("/users", async (req, res) => {
    const { password, ...fields } = userFields
      .extend({ password: passwordSchema })
      .parse(req.body);
    const created = await db.user.create({
      data: {
        ...fields,
        password: await bcrypt.hash(password, 12),
        mustChangePassword: true,
      },
      select: profile,
    });
    res.status(201).json(created);
  });
  admin.put("/users/:id", async (req, res) => {
    const fields = userFields.parse(req.body);
    const id = req.params.id;
    if (id === res.locals.user.id && fields.role !== "ADMIN")
      return void res.sendStatus(403);
    const old = await db.user.findUniqueOrThrow({
      where: { id },
      select: profile,
    });
    const emailChanged = fields.email !== old.email;
    const invalidate = emailChanged || fields.role !== old.role;
    await db.user.update({
      where: { id },
      data: {
        ...fields,
        ...(invalidate
          ? { authVersion: { increment: 1 }, sessions: { deleteMany: {} } }
          : {}),
        ...(emailChanged
          ? { emailAlerts: false, verifyHash: null, verifyUntil: null }
          : {}),
      },
    });
    res.sendStatus(204);
  });
  admin.post("/users/:id/reset", async (req, res) => {
    if (req.params.id === res.locals.user.id) return void res.sendStatus(403);
    const password = passwordSchema.parse(req.body.password);
    await db.user.update({
      where: { id: req.params.id },
      data: {
        password: await bcrypt.hash(password, 12),
        mustChangePassword: true,
        authVersion: { increment: 1 },
        sessions: { deleteMany: {} },
        verifyHash: null,
        verifyUntil: null,
      },
    });
    res.sendStatus(204);
  });
  admin.delete("/users/:id", async (req, res) => {
    if (req.params.id === res.locals.user.id) return void res.sendStatus(403);
    const email = z.email().parse(req.body.email);
    const removed = await db.user.delete({
      where: { id: req.params.id, email },
      select: {
        records: {
          select: { fileKey: true, attachments: { select: { fileKey: true } } },
        },
      },
    });
    const keys = removed.records
      .flatMap((r) => [r.fileKey, ...r.attachments.map((a) => a.fileKey)])
      .filter((k): k is string => !!k);
    let failed = false;
    for (const key of keys)
      try {
        await storage.remove(key);
      } catch {
        failed = true;
        console.error("Attachment cleanup needed", key);
      }
    res.json({ cleanupFailed: failed });
  });
  admin.get("/test-groups", async (_req, res) => {
    const groups = await db.testGroup.findMany({
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        translatedName: true,
        _count: { select: { tests: true, urineTests: true } },
      },
    });
    res.json(
      groups.map((g) => ({
        ...g,
        _count: { ...g._count, tests: g._count.tests + g._count.urineTests },
      })),
    );
  });
  admin.post("/test-groups", async (req, res) => {
    res
      .status(201)
      .json(await db.testGroup.create({ data: groupFields.parse(req.body) }));
  });
  admin.put("/test-groups/:id", async (req, res) => {
    res.json(
      await db.testGroup.update({
        where: { id: req.params.id },
        data: groupFields.parse(req.body),
      }),
    );
  });
  admin.delete("/test-groups/:id", async (req, res) => {
    if (await db.urineTest.count({ where: { groupId: req.params.id } }))
      return void res
        .status(409)
        .send("This group contains the Urine FEME panel.");
    await db.testGroup.delete({ where: { id: req.params.id } });
    res.sendStatus(204);
  });
  admin.get("/urine-tests", async (_req, res) => {
    res.json(await db.urineTest.findMany());
  });
  admin.put("/urine-tests/:key", async (req, res) => {
    const key = z.enum(urineKeys).parse(req.params.key);
    const data = urineDefinition.parse(req.body);
    res.json(await db.urineTest.update({ where: { key }, data }));
  });
  admin.get("/tests", async (_req, res) => {
    res.json(await db.labTest.findMany({ orderBy: { name: "asc" } }));
  });
  admin.get("/pending-tests", async (_req, res) => {
    res.json(
      await db.pendingTest.findMany({
        omit: { userId: true },
        orderBy: { name: "asc" },
      }),
    );
  });
  admin.post("/pending-tests/:id/approve", async (req, res) => {
    await db.$transaction((tx) => approveDefinition(tx, req.params.id));
    res.sendStatus(204);
  });
  admin.delete("/pending-tests/:id", async (req, res) => {
    await db.pendingTest.delete({ where: { id: req.params.id } });
    res.sendStatus(204);
  });
  admin.post("/tests/import", async (_req, res) => {
    res.json(await syncCatalog(db));
  });
  admin.post("/tests/assign-groups", async (_req, res) => {
    res.json(await assignTestGroups(db));
  });
  async function duplicate(test: z.infer<typeof testFields>, id?: string) {
    const key = testKey(test.name, test.unit);
    return (
      await db.labTest.findMany({
        select: { name: true, unit: true, id: true },
      })
    ).some((row) => row.id !== id && testKey(row.name, row.unit) === key);
  }
  admin.post("/tests", async (req, res) => {
    const data = catalogFields.parse(req.body);
    if (await duplicate(data))
      return void res.status(409).send("This test and unit already exist.");
    res.status(201).json(await db.labTest.create({ data }));
  });
  admin.put("/tests/:id", async (req, res) => {
    const data = catalogFields.parse(req.body);
    if (await duplicate(data, req.params.id))
      return void res.status(409).send("This test and unit already exist.");
    res.json(
      await db.labTest.update({
        where: { id: req.params.id },
        data,
      }),
    );
  });
  admin.delete("/tests/:id", async (req, res) => {
    await db.labTest.delete({ where: { id: req.params.id } });
    res.sendStatus(204);
  });
  return admin;
}
