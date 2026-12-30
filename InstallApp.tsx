import { useSyncExternalStore } from "react";
import { Download } from "lucide-react";
import { Button } from "./button";
import { t } from "./locale";

interface InstallPrompt extends Event {
  prompt(): Promise<unknown>;
}
let invite: InstallPrompt | undefined;
const standalone = matchMedia("(display-mode: standalone)");
const appleMobile =
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const changes = new EventTarget();
function update(next?: InstallPrompt) {
  invite = next;
  changes.dispatchEvent(new Event("change"));
}
function subscribe(notify: () => void) {
  changes.addEventListener("change", notify);
  standalone.addEventListener("change", notify);
  return () => {
    changes.removeEventListener("change", notify);
    standalone.removeEventListener("change", notify);
  };
}
function snapshot() {
  if (
    standalone.matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone
  )
    return null;
  return invite ?? (appleMobile ? "ios" : null);
}

if (
  import.meta.env.PROD &&
  window.isSecureContext &&
  "serviceWorker" in navigator
) {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    update(event as InstallPrompt);
  });
  window.addEventListener("appinstalled", () => update());
  navigator.serviceWorker
    .register("/sw.js", { updateViaCache: "none" })
    .catch((error) => {
      console.warn("Carefolio offline page unavailable", error);
    });
}

export function InstallApp() {
  const prompt = useSyncExternalStore(subscribe, snapshot);
  if (!prompt || !import.meta.env.PROD || !window.isSecureContext) return null;
  const label = t("Install Carefolio");
  if (prompt === "ios")
    return (
      <details className="mt-3 text-sm text-[#135e51]">
        <summary className="cursor-pointer font-semibold">{label}</summary>
        <p className="mt-2">
          {t("In Safari, tap Share, then Add to Home Screen.")}
        </p>
      </details>
    );
  return (
    <Button
      type="button"
      className="mt-2 w-full"
      variant="ghost"
      onClick={() => {
        update();
        void prompt
          .prompt()
          .catch(() => console.warn("Installation prompt unavailable"));
      }}
    >
      <Download size={16} />
      {label}
    </Button>
  );
}
