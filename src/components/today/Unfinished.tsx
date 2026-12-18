"use client";

import { useState, useTransition } from "react";
import { bringForward, letGo } from "@/app/actions/missions";
import { Card, SectionLabel } from "@/components/ui";
import { formatDayLabel, formatMinutes } from "@/lib/format";
import { IMPORTANCE_LABEL } from "@/lib/labels";
import type { UnfinishedMission } from "@/lib/missions/server";

/**
 * Unfinished missions from earlier days (§4). They stay here, across any
 * number of days, until the user brings them into today or lets them go.
 */
export function UnfinishedCard({ missions, todayMinutes }: { missions: UnfinishedMission[]; todayMinutes: number }) {
  const [open, setOpen] = useState(false);
  const count = missions.length;

  return (
    <Card className="flex flex-col gap-4" aria-label="Unfinished missions">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <SectionLabel>Unfinished missions</SectionLabel>
          <p className="mt-1 text-sm text-ink-muted">
            {count} {count === 1 ? "mission from an earlier day is" : "missions from earlier days are"} still waiting.
            Bring what matters into today, and let the rest go.
          </p>
        </div>
        {!open && (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="rounded-card bg-accent px-4 py-2 font-medium text-on-accent transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-ink"
          >
            Review
          </button>
        )}
      </div>
      {open && <UnfinishedList missions={missions} todayMinutes={todayMinutes} onClose={() => setOpen(false)} />}
    </Card>
  );
}

export function UnfinishedList({
  missions,
  todayMinutes,
  onClose,
  onBrought,
}: {
  missions: UnfinishedMission[];
  todayMinutes: number;
  onClose: () => void;
  /** Called after missions were brought into today. */
  onBrought?: () => void;
}) {
  // Optional missions start unticked, like the evening carry-over.
  const [picked, setPicked] = useState<Set<string>>(
    () => new Set(missions.filter((m) => m.importance !== "optional").map((m) => m.id)),
  );
  const [error, setError] = useState<string | null>(null);
  const [busy, startTransition] = useTransition();

  const chosen = missions.filter((m) => picked.has(m.id));
  const chosenMinutes = chosen.reduce((sum, m) => sum + m.estimatedMinutes, 0);
  const byDay = new Map<string, UnfinishedMission[]>();
  for (const m of missions) byDay.set(m.plannedDate, [...(byDay.get(m.plannedDate) ?? []), m]);
  const toggle = (id: string) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const bring = () =>
    startTransition(async () => {
      const r = await bringForward(chosen.map((m) => m.id));
      if (!r.ok) setError(r.error ?? "Couldn't bring those missions over.");
      else {
        setError(null);
        onBrought?.();
      }
    });
  const drop = (m: UnfinishedMission) => {
    if (!window.confirm(`Let go of “${m.title}”? It leaves this list for good.`)) return;
    startTransition(async () => {
      const r = await letGo(m.id);
      if (!r.ok) setError("Couldn't let that mission go. Please try again.");
    });
  };

  return (
    <div className="flex flex-col gap-4">
      {[...byDay].map(([day, items]) => (
        <section key={day} aria-label={formatDayLabel(day)} className="flex flex-col gap-1">
          <h3 className="text-xs font-medium text-ink-muted">{formatDayLabel(day)}</h3>
          <ul className="flex flex-col gap-1">
            {items.map((m) => (
              <li key={m.id} className="flex items-center gap-2 rounded-card px-2 py-1.5 hover:bg-canvas">
                <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                  <input
                    type="checkbox"
                    checked={picked.has(m.id)}
                    onChange={() => toggle(m.id)}
                    className="size-4 shrink-0 accent-[var(--color-accent)]"
                  />
                  <span className="min-w-0 flex-1 break-words text-sm">{m.title}</span>
                  <span className="hidden shrink-0 text-xs text-ink-muted sm:inline">
                    {IMPORTANCE_LABEL[m.importance]} · {formatMinutes(m.estimatedMinutes)}
                  </span>
                </label>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => drop(m)}
                  aria-label={`Let go of ${m.title}`}
                  className="shrink-0 rounded-card px-2 py-1 text-xs text-ink-muted hover:bg-surface-2 hover:text-ink disabled:opacity-60"
                >
                  Let go
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <p className="rounded-card bg-surface-2 px-4 py-3 text-sm text-ink-muted" aria-live="polite">
        {chosen.length > 0 ? (
          <>
            Today will have <span className="font-medium text-ink">{formatMinutes(todayMinutes + chosenMinutes)}</span>{" "}
            planned, including {formatMinutes(chosenMinutes)} brought over.
          </>
        ) : (
          "Tick the missions you want to bring into today."
        )}
      </p>

      {error && (
        <p role="alert" className="text-sm text-warn">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={busy || chosen.length === 0}
          onClick={bring}
          className="rounded-card bg-accent px-4 py-2 font-medium text-on-accent transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-ink disabled:opacity-60"
        >
          {busy ? "Saving…" : `Bring ${chosen.length} into today`}
        </button>
        <button type="button" onClick={onClose} className="rounded-card px-3 py-2 text-sm text-ink-muted hover:bg-surface-2">
          Not now
        </button>
      </div>
    </div>
  );
}
