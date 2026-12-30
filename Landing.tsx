import { useEffect, useState } from "react";
import { HeartPulse } from "lucide-react";
import { Account } from "./Forms";
import { Hills } from "./Hills";
import { Languages } from "./Preferences";
import { InstallApp } from "./InstallApp";

export function Landing({ done }: { done: () => void }) {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    let timer: number;
    function wake() {
      clearTimeout(timer);
      setIdle(false);
      timer = window.setTimeout(() => setIdle(true), 15000);
    }
    const events = [
      "pointermove",
      "pointerdown",
      "keydown",
      "input",
      "focusin",
      "wheel",
      "touchstart",
    ];
    events.forEach((type) =>
      window.addEventListener(type, wake, { passive: true }),
    );
    wake();
    return () => {
      clearTimeout(timer);
      events.forEach((type) => window.removeEventListener(type, wake));
    };
  }, []);
  return (
    <main className="landing">
      <Hills full />
      <section className="sign-in-window" data-idle={idle}>
        <header>
          <div>
            <HeartPulse size={28} /> Carefolio
          </div>
          <Languages />
        </header>
        <Account done={done} landing />
        <InstallApp />
      </section>
    </main>
  );
}
