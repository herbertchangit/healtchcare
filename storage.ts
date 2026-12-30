import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { mkdir, readFile, writeFile, unlink } from "node:fs/promises";
import { randomUUID } from "node:crypto";
const {
  S3_BUCKET: Bucket,
  S3_ENDPOINT: endpoint,
  AWS_REGION: region,
  S3_PATH_STYLE,
  S3_PREFIX = "carefolio",
} = process.env;
if (endpoint && !Bucket) throw Error("Set S3_BUCKET when using S3_ENDPOINT.");
if (Bucket && !region) throw Error("Set AWS_REGION for S3.");
if (endpoint) {
  const url = new URL(endpoint);
  if (
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    !(
      url.protocol === "https:" ||
      (url.protocol === "http:" &&
        ["127.0.0.1", "localhost", "objects"].includes(url.hostname))
    )
  )
    throw Error("Use an HTTPS S3 endpoint or a local emulator.");
}
if (S3_PATH_STYLE && !["true", "false"].includes(S3_PATH_STYLE))
  throw Error("Invalid S3_PATH_STYLE");
if (!/^[a-zA-Z0-9_-]+$/.test(S3_PREFIX)) throw Error("Invalid S3_PREFIX");
export const mode = Bucket ? "S3" : "Local";
const client = Bucket
  ? new S3Client({
      region,
      endpoint: endpoint || undefined,
      forcePathStyle: S3_PATH_STYLE ? S3_PATH_STYLE === "true" : !!endpoint,
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
    })
  : null;
export async function save(Body: Buffer) {
  const Key = (client ? S3_PREFIX + "/" : "") + randomUUID();
  if (client)
    await client.send(
      new PutObjectCommand({
        Bucket,
        Key,
        Body,
        ContentType: "application/octet-stream",
      }),
    );
  else {
    await mkdir("uploads", { recursive: true });
    await writeFile("uploads/" + Key, Body);
  }
  return client ? "s3:" + Bucket + ":" + Key : "local:" + Key;
}
function resolve(ref: string) {
  if (ref.startsWith("s3:")) {
    const [, bucket, Key] = ref.split(":");
    if (!client || bucket !== Bucket)
      throw Error("Original S3 bucket is unavailable");
    return { remote: true, Key };
  }
  const Key = ref.replace(/^local:/, "");
  if (!/^[a-f0-9-]{36}$/.test(Key)) throw Error("Invalid attachment reference");
  const remote =
    !ref.startsWith("local:") && process.env.LEGACY_STORAGE === "s3";
  if (remote && !client) throw Error("S3 disabled");
  return { remote, Key };
}
export async function retrieve(ref: string) {
  const { Key, remote } = resolve(ref);
  if (!remote || !client) return readFile("uploads/" + Key);
  const obj = await client.send(new GetObjectCommand({ Bucket, Key }));
  return Buffer.from(await obj.Body!.transformToByteArray());
}
export async function remove(ref: string) {
  const { Key, remote } = resolve(ref);
  if (remote && client)
    await client.send(new DeleteObjectCommand({ Bucket, Key }));
  else
    await unlink("uploads/" + Key).catch((e) => {
      if (e.code !== "ENOENT") throw e;
    });
}
