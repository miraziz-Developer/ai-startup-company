import { useEffect, useState } from "react";

// Local studio addition: floating pixel-office view of the agents (served from /office.html).
const STORAGE_KEY = "studio.officeMini.open";

export function OfficeMiniWindow({ companyKey }: { companyKey?: string | null }) {
  const [open, setOpen] = useState<boolean>(() => {
    try { return localStorage.getItem(STORAGE_KEY) !== "0"; } catch { return true; }
  });
  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, open ? "1" : "0"); } catch { /* ignore */ }
  }, [open]);

  const src = `/office.html?mini=1${companyKey ? `&c=${encodeURIComponent(companyKey)}` : ""}`;
  const full = `/office.html${companyKey ? `?c=${encodeURIComponent(companyKey)}` : ""}`;

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-4 right-4 z-40 rounded-full border border-border bg-card px-4 py-2 text-sm shadow-lg hover:bg-accent"
        title="AI Ofisni ochish"
      >
        🏢 AI Ofis
      </button>
    );
  }

  return (
    <div className="fixed bottom-4 right-4 z-40 w-[420px] overflow-hidden rounded-lg border border-border bg-card shadow-2xl">
      <div className="flex items-center gap-2 border-b border-border px-3 py-1.5 text-xs">
        <span className="font-medium">🏢 AI Ofis</span>
        <a href={full} target="_blank" rel="noreferrer" className="ml-auto text-muted-foreground hover:text-foreground" title="To'liq ekranda ochish">
          ⤢ kattalashtirish
        </a>
        <button type="button" onClick={() => setOpen(false)} className="text-muted-foreground hover:text-foreground" title="Yig'ish">
          ✕
        </button>
      </div>
      <iframe src={src} title="AI Ofis" className="block h-[262px] w-full border-0 bg-[#0f1117]" />
    </div>
  );
}
