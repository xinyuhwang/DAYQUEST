import Link from "next/link";
import { MonthGrid, monthLabel } from "@/components/MonthGrid";
import { Card, Chip, SectionLabel } from "@/components/ui";
import { evolutionStage, EVOLUTION_NAMES, shiftMonth, type Recap } from "@/engine";
import { formatMinutes } from "@/lib/format";
import { CATEGORY_LABEL, DIFFICULTY_LABEL, IMPORTANCE_LABEL } from "@/lib/labels";
import type { RecapPage } from "@/lib/recap/server";

const monthName = (month: string) =>
  new Date(`${month}-15T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "long" });
const shortDay = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric" });
const longDay = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", weekday: "long", month: "long", day: "numeric" });
const range = (start: string, end: string) => (start === end ? shortDay(start) : `${shortDay(start)} – ${shortDay(end)}`);
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** The opening line under the title (§12.3: a quiet month still reads as encouraging). */
function heroLine({ recap, inProgress, firstMonth }: RecapPage): string {
  if (recap.tone === "quiet") {
    return inProgress
      ? "This chapter is just getting started. One mission is all it takes to begin."
      : "Every adventure has quiet chapters. Your story picks up whenever you're ready.";
  }
  if (inProgress) return "The chapter is still being written. Here's how it's going so far.";
  if (firstMonth) return "Your first chapter. Every adventure starts with a few brave steps.";
  return recap.tone === "small"
    ? "Every mission counted. Here's what you did this month."
    : "Another chapter complete. Every small step brought you further.";
}

/** The monthly recap, v1 (§12.3): computed figures only, achievements first. */
export function RecapView({ page, today }: { page: RecapPage; today: string }) {
  const { recap, months, inProgress } = page;
  const index = months.indexOf(recap.month);
  const prev = index > 0 ? months[index - 1] : null;
  const next = index < months.length - 1 ? months[index + 1] : null;
  const quiet = recap.tone === "quiet";

  return (
    <div className="flex flex-col gap-4 sm:gap-5">
      <nav className="flex items-center justify-between gap-2" aria-label="Months">
        <Link href="/" className="rounded-card px-3 py-2 text-sm font-medium text-accent-ink hover:bg-accent-soft">
          ← Back to today
        </Link>
        <div className="flex items-center gap-1">
          <MonthLink month={prev} label="Previous month" symbol="‹" />
          <span className="min-w-32 text-center text-sm font-medium">{monthLabel(recap.month)}</span>
          <MonthLink month={next} label="Next month" symbol="›" />
        </div>
      </nav>

      <Hero page={page} />

      <section aria-label="Overview" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Missions completed" value={String(recap.missionsCompleted)} />
        <Stat label="Focus time" value={formatMinutes(recap.focusMinutes)} note="measured by the timer" />
        <Stat label="XP earned" value={recap.xpEarned.toLocaleString("en-US")} />
        <Stat label="Days showed up" value={String(recap.daysShowedUp)} note={`of ${plural(recap.daysCounted, "day")}`} />
      </section>

      {quiet ? (
        <Card className="flex flex-col gap-2">
          <SectionLabel>{inProgress ? "Ready when you are" : "A quiet month"}</SectionLabel>
          <p className="text-sm text-ink-muted">
            {inProgress
              ? `Plan a mission on Today and this page fills in as ${monthName(recap.month)} goes on.`
              : "Nothing was recorded this month, and that's okay. Rest is part of the journey. Nothing you earned before is lost."}
          </p>
        </Card>
      ) : (
        <>
          <Highlights recap={recap} />
          <Consistency recap={recap} today={today} />
          <Rhythm recap={recap} />
          <Categories recap={recap} />
        </>
      )}

      <Card className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <SectionLabel>{inProgress ? "Keep going" : "Next chapter"}</SectionLabel>
          <p className="mt-1 text-sm text-ink-muted">
            {inProgress
              ? `${monthName(recap.month)} isn't over yet. Every mission adds to this page.`
              : `${monthName(shiftMonth(recap.month, 1))} awaits. Your next adventure is waiting to be written.`}
          </p>
        </div>
        <Link
          href="/"
          className="rounded-card bg-accent px-4 py-2 text-sm font-medium text-on-accent hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-ink"
        >
          {inProgress ? "Back to today" : "Start next chapter →"}
        </Link>
      </Card>
    </div>
  );
}

function MonthLink({ month, label, symbol }: { month: string | null; label: string; symbol: string }) {
  const cls = "rounded-card px-2 py-1 text-ink-muted";
  if (!month)
    return (
      <span className={`${cls} opacity-30`} aria-hidden>
        {symbol}
      </span>
    );
  return (
    <Link href={`/recap?month=${month}`} aria-label={label} className={`${cls} hover:bg-surface-2`}>
      {symbol}
    </Link>
  );
}

function Hero({ page }: { page: RecapPage }) {
  const { recap, inProgress } = page;
  const levelUp = recap.levelEnd > recap.levelStart;
  return (
    <Card as="header" className="flex flex-col gap-3">
      <SectionLabel>
        Monthly recap · {range(recap.start, recap.end)}
        {inProgress ? " · so far" : ""}
      </SectionLabel>
      <h1 className="text-3xl font-semibold sm:text-4xl">
        Your {monthName(recap.month)} {inProgress ? "so far" : "Adventure"}
      </h1>
      <div className="flex flex-wrap items-center gap-2">
        {levelUp ? (
          <Chip tone="xp">
            Level {recap.levelStart} → {recap.levelEnd} · {EVOLUTION_NAMES[evolutionStage(recap.levelEnd)]}
          </Chip>
        ) : (
          <Chip tone="accent">
            Level {recap.levelEnd} · {EVOLUTION_NAMES[evolutionStage(recap.levelEnd)]}
          </Chip>
        )}
        {levelUp && <span className="text-sm text-ink-muted">{plural(recap.levelEnd - recap.levelStart, "level")} gained</span>}
      </div>
      <p className="text-ink-muted">{heroLine(page)}</p>
    </Card>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="flex flex-col rounded-card border border-line bg-surface p-4 shadow-card">
      <span className="text-2xl font-semibold tabular-nums sm:text-3xl">{value}</span>
      <span className="text-sm text-ink">{label}</span>
      {note && <span className="text-xs text-ink-muted">{note}</span>}
    </div>
  );
}

function Highlights({ recap }: { recap: Recap }) {
  const { hardest, bestWeek, mostFocusedDay, lowEnergyDays } = recap.highlights;
  const items: { title: string; body: string }[] = [];
  if (hardest)
    items.push({
      title: "Toughest mission conquered",
      body: `${hardest.title} · ${DIFFICULTY_LABEL[hardest.difficulty]}, ${IMPORTANCE_LABEL[hardest.importance]} · ${shortDay(hardest.day)}`,
    });
  if (bestWeek)
    items.push({
      title: "Best week",
      body: `Week ${bestWeek.number} (${range(bestWeek.start, bestWeek.end)}): ${plural(bestWeek.missions, "mission")} completed`,
    });
  if (mostFocusedDay)
    items.push({ title: "Most focused day", body: `${longDay(mostFocusedDay.day)}: ${formatMinutes(mostFocusedDay.minutes)} of focus` });
  if (lowEnergyDays > 0)
    items.push({
      title: "Kept going",
      body: `You made progress on ${plural(lowEnergyDays, "day")} that started with low energy.`,
    });
  if (recap.longestRun > 1) items.push({ title: "Longest run", body: `${recap.longestRun} days in a row with a completed mission` });
  if (items.length === 0) return null;

  return (
    <Card className="flex flex-col gap-3" aria-label="Highlights">
      <SectionLabel>Highlights</SectionLabel>
      <ul className="flex flex-col gap-3">
        {items.map((it) => (
          <li key={it.title} className="flex gap-3">
            <svg viewBox="0 0 24 24" className="mt-0.5 size-4 shrink-0 text-star" aria-hidden>
              <path fill="currentColor" d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z" />
            </svg>
            <div className="min-w-0">
              <p className="font-medium">{it.title}</p>
              <p className="break-words text-sm text-ink-muted">{it.body}</p>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function Consistency({ recap, today }: { recap: Recap; today: string }) {
  return (
    <Card className="flex flex-col gap-4" aria-label="Consistency">
      <div>
        <SectionLabel>Consistency</SectionLabel>
        <p className="mt-1 text-sm text-ink-muted">
          <span className="font-medium text-ink">
            Showed up {recap.daysShowedUp} of {plural(recap.daysCounted, "day")}
          </span>
          {recap.longestRun > 0 && ` · longest run: ${plural(recap.longestRun, "day")}`}
        </p>
      </div>
      <MonthGrid
        month={recap.month}
        start={recap.start}
        end={recap.end}
        today={today}
        checkins={recap.checkinDays}
        stars={recap.missionDays}
      />
    </Card>
  );
}

/** Horizontal bars with the value beside each: one measure per chart, no shared axis. */
function BarList({
  title,
  rows,
  tone,
}: {
  title: string;
  rows: { key: string; label: string; sub?: string; value: number; text: string }[];
  tone: "accent" | "xp";
}) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-medium">{title}</p>
      <ul className="flex flex-col gap-2">
        {rows.map((r) => (
          <li key={r.key} className="grid grid-cols-[4.5rem_1fr_auto] items-center gap-3 text-sm sm:grid-cols-[12rem_1fr_auto]">
            <span className="min-w-0 truncate text-ink-muted" title={r.sub ? `${r.label} · ${r.sub}` : r.label}>
              {r.label}
              {r.sub && <span className="hidden sm:inline"> · {r.sub}</span>}
            </span>
            <span className="h-2 rounded-chip bg-surface-2" aria-hidden>
              {r.value > 0 && (
                <span
                  className={`block h-full rounded-chip ${tone === "accent" ? "bg-accent" : "bg-xp"}`}
                  style={{ width: `${Math.max(2, (r.value / max) * 100)}%` }}
                />
              )}
            </span>
            <span className="min-w-12 text-right tabular-nums">{r.text}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Rhythm({ recap }: { recap: Recap }) {
  if (recap.weeks.length < 2) return null;
  const weekRows = (pick: (w: Recap["weeks"][number]) => number, text: (n: number) => string) =>
    recap.weeks.map((w) => ({ key: String(w.number), label: `Week ${w.number}`, sub: range(w.start, w.end), value: pick(w), text: text(pick(w)) }));
  return (
    <Card className="flex flex-col gap-5" aria-label="Weekly rhythm">
      <SectionLabel>Weekly rhythm</SectionLabel>
      <BarList title="Missions completed" tone="accent" rows={weekRows((w) => w.missions, String)} />
      {recap.focusMinutes > 0 && <BarList title="Focus time" tone="xp" rows={weekRows((w) => w.focusMinutes, formatMinutes)} />}
    </Card>
  );
}

function Categories({ recap }: { recap: Recap }) {
  if (recap.categories.length === 0) return null;
  return (
    <Card className="flex flex-col gap-4" aria-label="Where your effort went">
      <div>
        <SectionLabel>Where your effort went</SectionLabel>
        <p className="mt-1 text-xs text-ink-muted">
          Missions completed per category. Planned time is your estimate; focus time is what the timer measured.
        </p>
      </div>
      <ul className="flex flex-col gap-3">
        {recap.categories.map((c) => (
          <li key={c.category} className="flex flex-col gap-1">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
              <span className="font-medium">{CATEGORY_LABEL[c.category]}</span>
              <span className="tabular-nums text-ink-muted">
                {plural(c.missions, "mission")}
                {c.estimatedMinutes > 0 && ` · ${formatMinutes(c.estimatedMinutes)} planned`}
                {c.focusMinutes > 0 && ` · ${formatMinutes(c.focusMinutes)} focused`}
              </span>
            </div>
            <span className="h-2 rounded-chip bg-surface-2" aria-hidden>
              {c.missions > 0 && (
                <span
                  className="block h-full rounded-chip bg-accent"
                  style={{ width: `${Math.max(2, (c.missions / Math.max(1, recap.categories[0].missions)) * 100)}%` }}
                />
              )}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
