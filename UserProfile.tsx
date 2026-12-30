import { useEffect, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { api, message } from "./api";
import { Button } from "./button";
import { t } from "./locale";
import { ageOn, bloodGroups, sexes, type ProfileData } from "./profile";
import { day } from "./sample";

export function UserProfile({ editable }: { editable: boolean }) {
  const [profile, setProfile] = useState<ProfileData>();
  const [error, fail] = useState("");
  const [busy, wait] = useState(false);
  const [saved, confirmSave] = useState(false);
  const [visible, reveal] = useState(false);
  const [today, setToday] = useState(() => day());
  useEffect(() => {
    const controller = new AbortController();
    api
      .get<ProfileData>("/profile", { signal: controller.signal })
      .then(({ data }) => setProfile(data))
      .catch((e) => {
        if (!controller.signal.aborted) fail(message(e));
      });
    const timer = setInterval(() => setToday(day()), 60000);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, []);
  if (!profile)
    return error ? (
      <p role="alert">{error}</p>
    ) : (
      <p>{t("Loading Carefolio…")}</p>
    );
  function update<K extends keyof ProfileData>(key: K, value: ProfileData[K]) {
    setProfile((previous) => previous && { ...previous, [key]: value });
    confirmSave(false);
    fail("");
  }
  return (
    <form
      className="profile-form"
      autoComplete="off"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!editable || busy) return;
        wait(true);
        fail("");
        confirmSave(false);
        try {
          const response = await api.put<ProfileData>("/profile", profile);
          setProfile(response.data);
          confirmSave(true);
          reveal(false);
        } catch (e) {
          fail(message(e));
        } finally {
          wait(false);
        }
      }}
    >
      <h3>{t("User profile")}</h3>
      <fieldset disabled={busy || !editable}>
        <label className="wide">
          {t("Bio-Name")}
          <input
            name="bioName"
            maxLength={120}
            value={profile.bioName}
            onChange={(e) => update("bioName", e.target.value)}
          />
        </label>
        <label>
          {t("DOB")}
          <input
            name="dob"
            type="date"
            min="0001-01-01"
            max={today}
            value={profile.dob}
            onChange={(e) => update("dob", e.target.value)}
          />
        </label>
        <label>
          {t("Age")}
          <input name="age" readOnly value={ageOn(profile.dob, today) ?? "—"} />
        </label>
        <div className="wide relative">
          <label>
            NRIC
            <input
              name="nric"
              autoComplete="off"
              spellCheck={false}
              maxLength={40}
              value={profile.nric}
              type={visible ? "text" : "password"}
              onChange={(e) => update("nric", e.target.value)}
            />
          </label>
          <button
            type="button"
            aria-label={t(visible ? "Hide NRIC" : "Show NRIC")}
            aria-pressed={visible}
            onClick={() => reveal(!visible)}
          >
            {visible ? <EyeOff size={19} /> : <Eye size={19} />}
          </button>
        </div>
        <label>
          {t("Sex")}
          <select
            name="sex"
            value={profile.sex}
            onChange={(e) =>
              update("sex", e.target.value as ProfileData["sex"])
            }
          >
            <option value="">—</option>
            {sexes.map((value) => (
              <option key={value} value={value}>
                {t(value)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("Blood group")}
          <select
            name="bloodGroup"
            value={profile.bloodGroup}
            onChange={(e) =>
              update("bloodGroup", e.target.value as ProfileData["bloodGroup"])
            }
          >
            <option value="">—</option>
            {[...bloodGroups, "Unknown", "Other"].map((value) => (
              <option key={value} value={value}>
                {t(value)}
              </option>
            ))}
          </select>
        </label>
        {profile.bloodGroup === "Other" && (
          <label className="wide">
            {t("Other blood group")}
            <input
              name="otherBloodGroup"
              maxLength={60}
              value={profile.otherBloodGroup}
              onChange={(e) => update("otherBloodGroup", e.target.value)}
            />
          </label>
        )}
      </fieldset>
      {error && <p role="alert">{error}</p>}
      {editable && (
        <div className="flex items-center gap-3 mt-4">
          <Button disabled={busy}>{t("Save profile")}</Button>
          {saved && <span role="status">{t("Profile saved")}</span>}
        </div>
      )}
    </form>
  );
}
