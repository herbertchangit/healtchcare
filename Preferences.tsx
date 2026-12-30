import { useState } from "react";
import { Cloud, HardDrive, Mail } from "lucide-react";
import { api, message, type Home } from "./api";
import { Button } from "./button";
import { t, language } from "./locale";
import { InstallApp } from "./InstallApp";

export function Languages() {
  return (
    <select
      className="language"
      aria-label="Language / 語言 / 语言"
      value={language}
      onChange={(e) => {
        localStorage.setItem("carefolio.language", e.target.value);
        location.reload();
      }}
    >
      <option value="en">English</option>
      <option value="zh-Hant">繁體中文</option>
      <option value="zh-Hans">简体中文</option>
    </select>
  );
}
export function Preferences({
  data,
  refresh,
}: {
  data: Home;
  refresh: () => Promise<unknown>;
}) {
  const [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [code, set] = useState("");
  async function change(action: string) {
    wait(true);
    fail("");
    try {
      await api.post("/email/" + action, { code });
      set("");
      await refresh();
    } catch (e) {
      fail(message(e));
    } finally {
      wait(false);
    }
  }
  return (
    <div className="preferences">
      <InstallApp />
      <strong>
        {data.storageMode === "S3" ? <Cloud /> : <HardDrive />}
        {t("Attachment storage")} · {t(data.storageMode || "Local")}
      </strong>
      {data.role === "MEMBER" && (
        <>
          <strong>
            <Mail />
            {t("Email notifications")} ·{" "}
            {t(data.emailAlerts ? "Enabled" : "Off")}
          </strong>
          {!data.mailConfigured && <p>{t("Email is not configured.")}</p>}
          {data.emailAlerts ? (
            <Button
              disabled={busy}
              variant="outline"
              onClick={() => change("disable")}
            >
              {t("Turn off email alerts")}
            </Button>
          ) : (
            data.mailConfigured && (
              <>
                <p>
                  {t(
                    "Notify me when a record is added. Emails contain no report details.",
                  )}
                </p>
                {data.pending && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void change("confirm");
                    }}
                  >
                    <p>
                      {t(
                        "Enter the six-digit code sent to your email within 10 minutes.",
                      )}
                    </p>
                    <label>
                      {t("Verification code")}
                      <input
                        required
                        inputMode="numeric"
                        pattern="[0-9]{6}"
                        autoComplete="one-time-code"
                        maxLength={6}
                        value={code}
                        onChange={(e) => set(e.target.value)}
                      />
                    </label>
                    <Button disabled={busy}>{t("Verify and enable")}</Button>
                  </form>
                )}
                <Button
                  disabled={busy}
                  variant="outline"
                  onClick={() => change("request")}
                >
                  {t("Send verification code")}
                </Button>
              </>
            )
          )}
          <p role="alert">{error}</p>
        </>
      )}
    </div>
  );
}
