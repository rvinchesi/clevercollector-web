"use client";

import { useCallback, useState } from "react";

import type {
  WineCheckBottlePublic,
  WineCheckVerdict,
} from "@/lib/wineCheckTypes";

const VERDICT_PILL: Record<
  WineCheckVerdict,
  { label: string; active: string; idle: string }
> = {
  buy: {
    label: "Buy",
    active: "bg-emerald-700/90 text-emerald-50 ring-emerald-300/60",
    idle: "border-emerald-600/60 bg-emerald-950/40 text-emerald-100 hover:bg-emerald-900/50",
  },
  maybe: {
    label: "Maybe",
    active: "bg-amber-600/90 text-amber-50 ring-amber-300/60",
    idle: "border-amber-500/60 bg-amber-950/40 text-amber-100 hover:bg-amber-900/50",
  },
  skip: {
    label: "Skip",
    active: "bg-red-800/90 text-red-50 ring-red-300/60",
    idle: "border-red-600/60 bg-red-950/40 text-red-100 hover:bg-red-900/50",
  },
};

type Props = {
  sessionId: string;
  bottle: WineCheckBottlePublic;
};

export default function WineCheckBottleCard({ sessionId, bottle }: Props) {
  const [responses, setResponses] = useState(bottle.responses);
  const [pendingVerdict, setPendingVerdict] = useState<WineCheckVerdict | null>(null);
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [thanksName, setThanksName] = useState<string | null>(null);
  const [submittedVerdict, setSubmittedVerdict] = useState<WineCheckVerdict | null>(null);

  const subtitle = [bottle.wineName, bottle.vintage != null ? String(bottle.vintage) : null]
    .filter(Boolean)
    .join(" · ");

  const onSubmit = useCallback(async () => {
    if (!pendingVerdict) return;
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Please enter your name.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/check/respond", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          bottleId: bottle.id,
          responderName: trimmedName,
          verdict: pendingVerdict,
          note: note.trim() || undefined,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setError(json.error ?? "Could not send feedback. Try again.");
        return;
      }
      setThanksName(trimmedName);
      setSubmittedVerdict(pendingVerdict);
      setPendingVerdict(null);
      setResponses((prev) => [
        ...prev,
        {
          id: `local-${Date.now()}`,
          responderName: trimmedName,
          verdict: pendingVerdict,
          note: note.trim() || null,
        },
      ]);
    } catch {
      setError("Could not send feedback. Try again.");
    } finally {
      setSubmitting(false);
    }
  }, [bottle.id, name, note, pendingVerdict, sessionId]);

  return (
    <article className="rounded-2xl border border-white/15 bg-[#2a0f18]/85 p-5 shadow-lg shadow-black/25 md:p-6">
      <div className="flex gap-4">
        {bottle.labelImageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={bottle.labelImageUrl}
            alt=""
            className="h-[88px] w-[66px] shrink-0 rounded-lg border border-white/20 object-cover"
          />
        ) : (
          <div className="flex h-[88px] w-[66px] shrink-0 items-center justify-center rounded-lg border border-dashed border-white/25 bg-black/30 text-xs text-white/40">
            Label
          </div>
        )}
        <div className="min-w-0 flex-1">
          <h2 className="font-heading text-lg font-bold tracking-wide text-[#f2ead0]">
            {bottle.producer}
          </h2>
          <p className="mt-1 text-sm text-white/85">{subtitle}</p>
        </div>
      </div>

      {bottle.dossier ? <DossierBlock dossier={bottle.dossier} /> : null}

      {responses.length > 0 ? <ResponsesList responses={responses} /> : null}

      {thanksName && submittedVerdict ? (
        <p className="mt-4 text-sm text-[#f2ead0]">
          Thanks, {thanksName}! Your feedback has been sent.{" "}
          <span
            className={`ml-1 inline-flex rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${VERDICT_PILL[submittedVerdict].active}`}
          >
            {VERDICT_PILL[submittedVerdict].label}
          </span>
        </p>
      ) : (
        <>
          <div className="mt-5 flex flex-wrap gap-2">
            {(Object.keys(VERDICT_PILL) as WineCheckVerdict[]).map((verdict) => (
              <button
                key={verdict}
                type="button"
                onClick={() => setPendingVerdict(verdict)}
                className={`min-h-[44px] min-w-[5.5rem] flex-1 rounded-lg border px-3 text-xs font-extrabold uppercase tracking-wide transition ${
                  pendingVerdict === verdict
                    ? VERDICT_PILL[verdict].active
                    : VERDICT_PILL[verdict].idle
                }`}
              >
                {VERDICT_PILL[verdict].label}
              </button>
            ))}
          </div>

          {pendingVerdict ? (
            <div className="mt-4 space-y-3 rounded-xl border border-white/10 bg-black/25 p-4">
              <label className="block text-xs font-semibold uppercase tracking-wide text-[#d4b04a]">
                Your name
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                  className="mt-1 w-full rounded-lg border border-white/20 bg-[#1a0a10] px-3 py-2.5 text-sm text-white placeholder:text-white/35"
                  maxLength={80}
                />
              </label>
              <label className="block text-xs font-semibold uppercase tracking-wide text-white/70">
                Note (optional)
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Why buy or skip?"
                  rows={3}
                  className="mt-1 w-full rounded-lg border border-white/20 bg-[#1a0a10] px-3 py-2.5 text-sm text-white placeholder:text-white/35"
                  maxLength={500}
                />
              </label>
              {error ? <p className="text-sm text-red-300">{error}</p> : null}
              <button
                type="button"
                disabled={submitting}
                onClick={() => void onSubmit()}
                className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg border border-[#d4b04a]/50 bg-[linear-gradient(135deg,#f2ead0_0%,#d4b04a_45%,#b8872a_100%)] px-4 text-sm font-extrabold uppercase tracking-wide text-[#1a0a10] shadow-md disabled:opacity-60"
              >
                {submitting ? "Sending…" : "Submit"}
              </button>
            </div>
          ) : null}
        </>
      )}
    </article>
  );
}

function DossierBlock({
  dossier,
}: {
  dossier: NonNullable<WineCheckBottlePublic["dossier"]>;
}) {
  return (
    <div className="mt-4 rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm leading-relaxed text-white/80">
      {dossier.styleLine ? <p className="text-[#f2ead0]/95">{dossier.styleLine}</p> : null}
      {dossier.oneLiner ? <p className="mt-1 text-white/75">{dossier.oneLiner}</p> : null}
    </div>
  );
}

function ResponsesList({ responses }: { responses: WineCheckBottlePublic["responses"] }) {
  return (
    <ul className="mt-4 space-y-2 border-t border-white/10 pt-3 text-sm text-white/80">
      {responses.map((r) => (
        <li key={r.id}>
          <span className="font-semibold text-[#f2ead0]">{r.responderName}</span>
          <span
            className={`mx-2 inline-flex rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${VERDICT_PILL[r.verdict].active}`}
          >
            {VERDICT_PILL[r.verdict].label}
          </span>
          {r.note?.trim() ? <span className="text-white/75">— {r.note.trim()}</span> : null}
        </li>
      ))}
    </ul>
  );
}