require("dotenv/config");
const { randomBytes } = require("node:crypto");
const { appendFileSync } = require("node:fs");
if (!process.env.PROFILE_KEY) {
  appendFileSync(
    ".env",
    "\nPROFILE_KEY=" + randomBytes(32).toString("hex") + "\n",
    { mode: 0o600 },
  );
}
