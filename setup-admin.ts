import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { randomBytes, randomUUID } from "node:crypto";
import { writeFile, unlink } from "node:fs/promises";
import bcrypt from "bcryptjs";
const db = new PrismaClient();
const path = ".env.admin-login";
const email = "admin@carefolio.local";
try {
  if (await db.user.count({ where: { role: "ADMIN" } })) {
    console.log("An administrator already exists. No changes made.");
  } else {
    if (await db.user.findUnique({ where: { email } }))
      throw Error("Bootstrap email is already in use.");
    const password = randomBytes(24).toString("base64url");
    const id = randomUUID();
    await writeFile(
      path,
      "Carefolio administrator · http://127.0.0.1:4173/admin\nEmail  " +
        email +
        "\nTemporary password  " +
        password +
        "\n\nChange this password at first sign-in. Keep this file private.\nAccount " +
        id +
        "\n",
      { flag: "wx", mode: 0o600 },
    );
    try {
      await db.user.create({
        data: {
          id,
          name: "Administrator",
          email,
          password: await bcrypt.hash(password, 12),
          role: "ADMIN",
          mustChangePassword: true,
        },
      });
    } catch (e) {
      await unlink(path);
      throw e;
    }
    console.log(
      "First administrator created. See .env.admin-login for the temporary password.",
    );
  }
} finally {
  await db.$disconnect();
}
