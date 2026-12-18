"use client";

import { useRouter } from "next/navigation";
import { useOptimistic, useState, useTransition } from "react";
import { adaptSplit, calculateCapacity, capacityUsage, planSessions, workKind, LONG_BREAK_EVERY } from "@/engine";
import { createMission, moveMission, reorderMissions } from "@/app/actions/missions";
import { Card, Chip, SectionLabel } from "@/components/ui";
import { formatMinutes } from "@/lib/format";
import { FOCUS_LABEL, IMPORTANCE_LABEL } from "@/lib/labels";
import type { LatestCheckin, Mission, UnfinishedMission } from "@/lib/missions/server";
import { SETUP_STEP_LABEL, SETUP_STEPS, type SetupStep } from "@/lib/setup/steps";
import { CheckinForm } from "./Checkin";
import { MissionForm } from "./MissionForm";
import { MissionItem } from "./MissionItem";
import { UnfinishedList } from "./Unfinished";

const PRIMARY =
  "rounded-card bg-accent px-4 py-2 font-medium text-on-accent transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-ink disabled:opacity-60";
const QUIET = "rounded-card px-3 py-2 text-sm text-ink-muted hover:bg-surface-2";

/**
 * The morning setup (§3): review unfinished missions → plan today → check in
 * → suggestions for the plan. The step lives in the URL, so a reload keeps it.
 */
export function MorningSetup({
  step,
  missions,
  unfinished,
  checkin,
  used,
}: {
  step: SetupStep;
  missions: Mission[];
  unfinished: UnfinishedMission[];
  checkin: LatestCheckin | null;
  /** Minutes done since the check-in, by kind (for suggestions after a re-check-in). */
  used: { deep: number; light: number };
}) {
  const router = useRouter();
  const go = (to: SetupStep | null) => router.push(to ? `/?step=${to}` : "/");
  const plannedMinutes = missions.reduce((sum, m) => sum + m.estimatedMinutes, 0);

  return (
    <div className="flex flex-col gap-4 sm:gap-5" aria-label="Morning setup">
      <Steps current={step} reviewSkipped={unfinished.length === 0} />

      {step === "review" && (
        <Card className="flex flex-col gap-4">
          <StepTitle
            title="Review unfinished missions"
            hint={`${unfinished.length} ${unfinished.length === 1 ? "mission from an earlier day is" : "missions from earlier days are"} still waiting. Bring what matters into today, and let the rest go.`}
          />
          <UnfinishedList
            missions={unfinished}
            todayMinutes={plannedMinutes}
            onBrought={() => go("plan")}
            onClose={() => go("plan")}
          />
        </Card>
      )}

      {step === "plan" && <PlanStep missions={missions} plannedMinutes={plannedMinutes} onNext={() => go("checkin")} />}

      {step === "checkin" && (
        <Card className="flex flex-col gap-4">
          <StepTitle
            title="How are you starting the day?"
            hint={
              missions.length > 0
                ? `Four quick questions to size your ${formatMinutes(plannedMinutes)} plan to how you actually feel.`
                : "Four quick questions to size today to how you actually feel."
            }
          />
          <CheckinForm
            previous={checkin}
            onSaved={() => go("suggest")}
            onCancel={() => go("plan")}
            cancelLabel="← Back"
          />
        </Card>
      )}

      {step === "suggest" && checkin && (
        <Suggestions missions={missions} checkin={checkin} used={used} onDone={() => go(null)} />
      )}

      {step === "plan" && unfinished.length > 0 && (
        <button type="button" onClick={() => go("review")} className={`${QUIET} self-start`}>
          ← Back to review
        </button>
      )}
    </div>
  );
}

function Steps({ current, reviewSkipped }: { current: SetupStep; reviewSkipped: boolean }) {
  const at = SETUP_STEPS.indexOf(current);
  return (
    <ol className="flex flex-wrap gap-x-4 gap-y-1 px-1 text-sm" aria-label="Setup steps">
      {SETUP_STEPS.map((s, i) => {
        const state = i === at ? "current" : i < at ? "done" : "todo";
        return (
          <li
            key={s}
            aria-current={state === "current" ? "step" : undefined}
            className={`flex items-center gap-1.5 ${state === "current" ? "font-semibold text-accent-ink" : state === "done" ? "text-ink" : "text-ink-muted"}`}
          >
            <span
              className={`flex size-5 items-center justify-center rounded-full text-xs ${
                state === "current"
                  ? "bg-accent text-on-accent"
                  : state === "done"
                    ? "bg-xp-soft text-xp"
                    : "bg-surface-2"
              }`}
              aria-hidden
            >
              {state === "done" ? "✓" : i + 1}
            </span>
            {SETUP_STEP_LABEL[s]}
            {s === "review" && reviewSkipped && state !== "current" && (
              <span className="sr-only">(nothing to review)</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function StepTitle({ title, hint }: { title: string; hint: string }) {
  return (
    <div>
      <h2 className="text-xl font-semibold">{title}</h2>
      <p className="mt-1 text-sm text-ink-muted">{hint}</p>
    </div>
  );
}

function PlanStep({
  missions,
  plannedMinutes,
  onNext,
}: {
  missions: Mission[];
  plannedMinutes: number;
  onNext: () => void;
}) {
  return (
    <Card className="flex flex-col gap-4">
      <StepTitle title="Plan today's missions" hint="What would make today count? Add your missions, then check in." />
      {missions.length > 0 && (
        <ul className="flex flex-col divide-y divide-line" aria-label="Today's missions">
          {missions.map((m) => (
            <MissionItem key={m.id} mission={m} day="today" />
          ))}
        </ul>
      )}
      <div className="rounded-card border border-line bg-canvas p-4">
        <MissionForm action={createMission} day="today" submitLabel="Add mission" />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
        <p className="text-sm text-ink-muted" aria-live="polite">
          {missions.length === 0
            ? "Add at least one mission to continue."
            : `${missions.length} ${missions.length === 1 ? "mission" : "missions"} · ${formatMinutes(plannedMinutes)} planned`}
        </p>
        <button type="button" onClick={onNext} disabled={missions.length === 0} className={PRIMARY}>
          Done planning →
        </button>
      </div>
    </Card>
  );
}

/** The plan after the check-in (§7.5): what fits, deep vs light work, the user's own order, focus sessions. */
function Suggestions({
  missions,
  checkin,
  used,
  onDone,
}: {
  missions: Mission[];
  checkin: LatestCheckin;
  used: { deep: number; light: number };
  onDone: () => void;
}) {
  const [busy, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  // Reorders show at once; the server's order replaces this on refresh.
  const [order, setOrder] = useOptimistic(missions);
  const report = calculateCapacity({
    availableMinutes: checkin.availableMinutes,
    energy: checkin.energy,
    focus: checkin.focus,
  });
  const open = order.filter((m) => m.status !== "done");
  const openMinutes = open.reduce((sum, m) => sum + m.estimatedMinutes, 0);
  const planned = { deep: used.deep, light: used.light };
  for (const m of open) planned[workKind(m)] += m.estimatedMinutes;
  const shares = adaptSplit({ deep: report.deepWorkMinutes, light: report.lightWorkMinutes }, planned);
  const left = capacityUsage(used.deep + used.light, checkin.recommendedMinutes).leftMinutes;
  const over = openMinutes - left;
  const sessions = planSessions(shares);

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, fail: string) =>
    startTransition(async () => {
      const r = await fn();
      setError(r.ok ? null : (r.error ?? fail));
    });
  const shift = (id: string, by: -1 | 1) => {
    const i = order.findIndex((m) => m.id === id);
    const j = i + by;
    if (i < 0 || j < 0 || j >= order.length) return;
    const next = [...order];
    [next[i], next[j]] = [next[j], next[i]];
    startTransition(async () => {
      setOrder(next);
      const r = await reorderMissions(next.map((m) => m.id));
      setError(r.ok ? null : (r.error ?? "Couldn't save the order."));
    });
  };

  return (
    <>
      <Card className="flex flex-col gap-2">
        <h2 className="text-xl font-semibold">Here&apos;s your plan for today</h2>
        <p className="text-sm text-ink-muted">
          <span className="font-medium text-ink">{formatMinutes(left)}</span> of focused work is realistic today, and
          you have <span className="font-medium text-ink">{formatMinutes(openMinutes)}</span> planned.
        </p>
      </Card>

      {error && (
        <p role="alert" className="rounded-card bg-warn-soft px-4 py-3 text-sm text-warn">
          {error}
        </p>
      )}

      <Card className="flex flex-col gap-2" aria-label="Fit">
        <SectionLabel>1 · Does it fit?</SectionLabel>
        <p className="text-sm" data-testid="suggest-fit">
          {over > 0 ? (
            <>
              <Chip tone="warn">Over by {formatMinutes(over)}</Chip> Your plan is {formatMinutes(over)} more than
              today&apos;s capacity. You decide what can wait: use Move to tomorrow below on anything you like.
            </>
          ) : (
            <>
              <Chip tone="xp">Fits</Chip>{" "}
              {over < 0 ? `Your plan fits, with ${formatMinutes(-over)} to spare.` : "Your plan fits exactly."}
            </>
          )}
        </p>
      </Card>

      <Card className="flex flex-col gap-2" aria-label="Deep and light work">
        <SectionLabel>2 · Deep and light work</SectionLabel>
        <p className="text-sm">
          With <span className="font-medium">{FOCUS_LABEL[checkin.focus]}</span> focus, up to{" "}
          {formatMinutes(report.deepWorkMinutes)} of deep work is realistic today.
        </p>
        <p className="text-sm text-ink-muted" data-testid="suggest-deep">
          {shares.deepOver > 0
            ? `You planned ${formatMinutes(planned.deep)} of deep work, ${formatMinutes(shares.deepOver)} more than that.`
            : planned.deep === 0
              ? `No deep work planned, so all ${formatMinutes(shares.light)} goes to light work.`
              : `You planned ${formatMinutes(planned.deep)} of deep work; the other ${formatMinutes(shares.toLight)} goes to light work, ${formatMinutes(shares.light)} in all.`}
        </p>
        <p className="text-xs text-ink-muted">
          Deep work: Deep Work missions, and Hard missions in Research, Learning or Writing.
        </p>
      </Card>

      <Card className="flex flex-col gap-3" aria-label="Your order">
        <SectionLabel>3 · Your order</SectionLabel>
        <p className="text-sm text-ink-muted">
          In the order you added them. Move any mission up or down, or to tomorrow.
        </p>
        <ol className="flex flex-col gap-1">
          {order.map((m, i) => (
            <li key={m.id} className="flex items-center gap-2 rounded-card bg-canvas px-3 py-2 text-sm">
              <span className="w-5 shrink-0 text-right tabular-nums text-ink-muted">{i + 1}.</span>
              <span
                className={`min-w-0 flex-1 break-words ${m.status === "done" ? "text-ink-muted line-through" : ""}`}
              >
                {m.title}
                <span className="block text-xs text-ink-muted">
                  {IMPORTANCE_LABEL[m.importance]} · {workKind(m) === "deep" ? "Deep" : "Light"} ·{" "}
                  {formatMinutes(m.estimatedMinutes)}
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-0.5">
                <button
                  type="button"
                  disabled={busy || i === 0}
                  onClick={() => shift(m.id, -1)}
                  aria-label={`Move ${m.title} up`}
                  className="rounded-card px-2 py-1 text-ink-muted hover:bg-surface-2 disabled:opacity-30"
                >
                  ↑
                </button>
                <button
                  type="button"
                  disabled={busy || i === order.length - 1}
                  onClick={() => shift(m.id, 1)}
                  aria-label={`Move ${m.title} down`}
                  className="rounded-card px-2 py-1 text-ink-muted hover:bg-surface-2 disabled:opacity-30"
                >
                  ↓
                </button>
                {m.status !== "done" && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => run(() => moveMission(m.id, "tomorrow"), "Couldn't move the mission.")}
                    aria-label={`Move ${m.title} to tomorrow`}
                    className="rounded-card px-2 py-1 text-xs font-medium text-accent-ink hover:bg-accent-soft disabled:opacity-60"
                  >
                    Tomorrow
                  </button>
                )}
              </span>
            </li>
          ))}
        </ol>
      </Card>

      <Card className="flex flex-col gap-2" aria-label="Focus sessions">
        <SectionLabel>4 · Focus sessions</SectionLabel>
        <p className="text-sm">
          {sessions.total === 0
            ? "Less than one 25-minute session today. A short, single session still counts."
            : `About ${sessions.total} focus ${sessions.total === 1 ? "session" : "sessions"} of 25 min${
                sessions.total > 1 ? `: ${sessions.deep} deep, ${sessions.light} light` : ""
              }.`}
        </p>
        <p className="text-sm text-ink-muted">
          Take a short break after each session and a longer one after every {LONG_BREAK_EVERY}th. The buffer of{" "}
          {formatMinutes(report.bufferMinutes)} is there for the unexpected.
        </p>
      </Card>

      <div className="flex justify-end px-1">
        <button type="button" onClick={onDone} className={PRIMARY}>
          Start my day →
        </button>
      </div>
    </>
  );
}
