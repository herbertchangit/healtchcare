import "dotenv/config";
import { spawn } from "node:child_process";
import { chromium } from "playwright";
import { PrismaClient } from "@prisma/client";
import assert from "node:assert/strict";
import {
  S3Client,
  CreateBucketCommand,
  ListObjectsV2Command,
  DeleteBucketCommand,
} from "@aws-sdk/client-s3";
const id = crypto.randomUUID(),
  email = id + "@example.invalid";
const settings = {
  PORT: "4187",
  HOST: "127.0.0.1",
  SMTP_URL: "smtp://127.0.0.1:11025",
  MAIL_FROM: "local@example.invalid",
  AWS_REGION: "us-east-1",
  AWS_ACCESS_KEY_ID: "local-test",
  AWS_SECRET_ACCESS_KEY: "local-test-secret",
  S3_BUCKET: "care-" + id,
  S3_ENDPOINT: "http://127.0.0.1:18333",
  S3_PATH_STYLE: "true",
  S3_PREFIX: "tests",
};
const s3 = new S3Client({
  endpoint: settings.S3_ENDPOINT,
  forcePathStyle: true,
  region: settings.AWS_REGION,
  credentials: {
    accessKeyId: settings.AWS_ACCESS_KEY_ID,
    secretAccessKey: settings.AWS_SECRET_ACCESS_KEY,
  },
});
const Bucket = settings.S3_BUCKET;
await s3.send(new CreateBucketCommand({ Bucket }));
const db = new PrismaClient();
const app = spawn(
  process.execPath,
  ["--import", "tsx", "server.ts", "--production"],
  {
    env: { ...process.env, ...settings },
    windowsHide: true,
    stdio: ["ignore", "pipe", "inherit"],
  },
);
const baseURL = "http://127.0.0.1:4187";
let browser;
async function mail(subject) {
  for (let n = 0; n < 40; n++) {
    const inbox = "http://127.0.0.1:18025/api/v1/";
    const { messages } = await (await fetch(inbox + "messages")).json();
    const m = messages.find(
      (x) => x.To[0].Address === email && x.Subject === subject,
    );
    if (m) return (await (await fetch(inbox + "message/" + m.ID)).json()).Text;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw Error("Local test mail not found");
}
try {
  await new Promise((resolve, reject) => {
    app.stdout.once("data", resolve);
    app.once("exit", () => reject(Error("Server stopped")));
  });
  browser = await chromium.launch({ channel: "chrome" });
  const p = await browser.newPage({
    baseURL,
    viewport: { width: 390, height: 844 },
  });
  p.setDefaultTimeout(9000);
  p.on("pageerror", console.error);
  await p.goto("/");
  for (const [lang, heading] of [
    ["zh-Hans", "总览"],
    ["zh-Hant", "總覽"],
  ]) {
    await p.locator("select.language").selectOption(lang);
    await p.getByRole("heading", { name: new RegExp(heading) }).waitFor();
    assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
  }
  await p.locator(".user").click();
  await p.getByText("建立帳戶").click();
  await p.getByLabel("姓名").fill("測試用戶");
  await p.getByLabel("電郵地址").fill(email);
  await p.getByLabel("密碼").fill(crypto.randomUUID());
  await p.getByRole("button", { name: "建立帳戶" }).click();
  await p.getByText("你好，測試用戶").waitFor();
  await p.locator(".user").click();
  await p.getByText("傳送驗證碼").click();
  const code = (await mail("驗證電郵地址")).match(/\d{6}/)[0];
  await p.getByLabel("驗證碼", { exact: true }).fill("000000");
  await p.getByText("驗證並啟用").click();
  await p.getByText("驗證碼錯誤或已過期。").waitFor();
  await p.getByLabel("驗證碼", { exact: true }).fill(code);
  await p.getByText("驗證並啟用").click();
  await p.getByText("關閉電郵通知").waitFor();
  const req = p.request,
    headers = { "X-Care": "1", "X-Language": "zh-Hant" };
  const entry = {
    kind: "Treatment",
    title: "私密測試",
    date: "2026-01-01",
    details: { provider: "", notes: "", treatment: "範例", results: [] },
  };
  const bytes = Buffer.from("synthetic");
  assert.equal(
    (
      await req.post("/api/records", {
        headers,
        multipart: {
          record: JSON.stringify(entry),
          file: {
            name: "報告.pdf",
            mimeType: "application/pdf",
            buffer: bytes,
          },
        },
      })
    ).status(),
    201,
  );
  const activity = await mail("帳戶動態");
  assert(!activity.includes(entry.title) && !activity.includes("報告"));
  const home = await (await req.get("/api/home")).json();
  assert.equal(home.storageMode, "S3");
  const record = home.records[0];
  assert.equal(record.fileName, "報告.pdf");
  assert.deepEqual(
    await (await req.get("/api/files/" + record.id)).body(),
    bytes,
  );
  const list = async () =>
    (await s3.send(new ListObjectsV2Command({ Bucket }))).Contents || [];
  assert.equal((await list()).length, 1);
  await p.getByText("關閉電郵通知").click();
  await p.getByText("傳送驗證碼").waitFor();
  assert.equal((await (await req.get("/api/home")).json()).emailAlerts, false);
  assert.equal(
    (await req.delete("/api/records/" + record.id, { headers })).status(),
    204,
  );
  assert.equal((await list()).length, 0);
  console.log(
    "Chinese UI, verification, localized notification, opt-out and S3 attachment round trip passed",
  );
} finally {
  await browser?.close();
  app.kill();
  await db.user.deleteMany({ where: { email } });
  await db.$disconnect();
  await s3
    .send(new DeleteBucketCommand({ Bucket }))
    .catch(() => console.error("Test bucket retained", Bucket));
}
