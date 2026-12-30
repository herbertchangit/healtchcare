import "dotenv/config";
import { mail } from "./mail";
import { save, retrieve, remove, mode } from "./storage";
import { randomBytes } from "node:crypto";
if (mail) {
  try {
    await mail.verify();
    console.log("SMTP connection verified. No message sent.");
  } catch {
    console.error(
      "SMTP connection failed. Check host, port, TLS and credentials.",
    );
    process.exitCode = 1;
  }
} else console.log("SMTP disabled");
const data = randomBytes(32);
try {
  const key = await save(data);
  try {
    if (!(await retrieve(key)).equals(data)) throw Error();
  } finally {
    await remove(key);
  }
  console.log(mode + " write, read and delete passed");
} catch {
  console.error(
    mode + " storage check failed. Check region, endpoint, bucket and access.",
  );
  process.exitCode = 1;
}
