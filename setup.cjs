const secret = () => require("crypto").randomBytes(32).toString("hex");
const password = secret();
require("fs").writeFileSync(
  ".env",
  `DB_PASSWORD=${password}
DATABASE_URL=postgresql://care:${password}@127.0.0.1:15438/care
JWT_SECRET=${secret()}
PROFILE_KEY=${secret()}
`,
  { flag: "wx" },
);
