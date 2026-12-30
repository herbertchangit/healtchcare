import nodemailer from "nodemailer";
import { z } from "zod";
const { SMTP_URL, MAIL_FROM } = process.env;
if (Boolean(SMTP_URL) !== Boolean(MAIL_FROM))
  throw Error("Set both SMTP_URL and MAIL_FROM.");
if (MAIL_FROM) z.email().parse(MAIL_FROM);
function transport(url: string) {
  const u = new URL(url);
  if (!["smtp:", "smtps:"].includes(u.protocol) || u.search || u.hash)
    throw Error("Use an SMTP URL without query parameters.");
  const local = ["localhost", "127.0.0.1", "inbox"].includes(u.hostname);
  return nodemailer.createTransport({
    host: u.hostname,
    port: Number(u.port) || (u.protocol === "smtps:" ? 465 : 587),
    secure: u.protocol === "smtps:",
    requireTLS: !local && u.protocol === "smtp:",
    auth: u.username
      ? {
          user: decodeURIComponent(u.username),
          pass: decodeURIComponent(u.password),
        }
      : undefined,
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
    disableFileAccess: true,
    disableUrlAccess: true,
  });
}
export const mail = SMTP_URL ? transport(SMTP_URL) : null;
export async function deliver(
  to: string,
  language: string | undefined,
  code?: string,
) {
  if (!mail) throw Error("Email disabled");
  const i = language === "zh-Hant" ? 1 : language === "zh-Hans" ? 2 : 0;
  const subject = (
    code
      ? ["Verify your email", "驗證電郵地址", "验证邮箱地址"]
      : ["Account activity", "帳戶動態", "账户动态"]
  )[i];
  const text = (
    code
      ? [
          "Your verification code is " + code + ". It expires in 10 minutes.",
          "你的驗證碼是 " + code + "，有效期為 10 分鐘。",
          "你的验证码是 " + code + "，有效期为 10 分钟。",
        ]
      : [
          "A record was added to your account. Sign in to review it or turn off email alerts.",
          "你的帳戶已新增一筆紀錄。請登入查看或關閉電郵通知。",
          "你的账户已添加一条记录。请登录查看或关闭邮件通知。",
        ]
  )[i];
  await mail.sendMail({ from: MAIL_FROM, to, subject, text });
}
