"use client";

import { useState } from "react";
import { DAILY_BONUS_XP, daysToNextRunBonus, RUN_BONUS_DAYS } from "@/engine";
import { Card, SectionLabel } from "@/components/ui";
import type { PunchCard as PunchCardData } from "@/lib/punch/server";

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];
const BONUS = DAILY_BONUS_XP.five_day_run;

/** "2026-11" → first day, days in month, weekday of the 1st (0 = Sunday). */
function monthInfo(month: string) {
  const [y, m] = month.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { y, m, days, startWeekday: first.getUTCDay() };
}
const shiftMonth = (month: string, by: number) => {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7);
};
const monthLabel = (month: string) =>
  new Date(`${month}-15T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "long", year: "numeric" });

/**
 * The punch card (§12.1): every day since signup. A blue circle marks a
 * morning check-in, a star marks a day with a completed mission. Completing
 * missions 5 days in a row earns a bonus.
 */
export function PunchCard({ card }: { card: PunchCardData }) {
  const firstMonth = card.start.slice(0, 7);
  const lastMonth = card.today.slice(0, 7);
  const [month, setMonth] = useState(lastMonth);
  const checkins = new Set(card.checkins);
  const stars = new Set(card.stars);
  const { y, m, days, startWeekday } = monthInfo(month);
  const toNext = daysToNextRunBonus(card.run, RUN_BONUS_DAYS);

  const cells: (string | null)[] = [
    ...Array<null>(startWeekday).fill(null),
    ...Array.from({ length: days }, (_, i) => `${y}-${String(m).padStart(2, "0")}-${String(i + 1).padStart(2, "0")}`),
  ];

  return (
    <Card className="flex flex-col gap-4" aria-label="Punch card">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <SectionLabel>Punch card</SectionLabel>
          <p className="mt-1 text-sm text-ink-muted" aria-live="polite">
            {card.run > 0 ? (
              <>
                <span className="font-medium text-ink">
                  {card.run}-day run{card.starredToday ? "" : " (through yesterday)"}
                </span>
                {` · ${toNext === 1 ? (card.starredToday ? "one more day" : "complete a mission today") : `${toNext} more days`} for +${BONUS} XP`}
              </>
            ) : (
              `Complete a mission ${RUN_BONUS_DAYS} days in a row for +${BONUS} XP.`
            )}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setMonth(shiftMonth(month, -1))}
            disabled={month <= firstMonth}
            aria-label="Previous month"
            className="rounded-card px-2 py-1 text-ink-muted hover:bg-surface-2 disabled:opacity-30"
          >
            ‹
          </button>
          <span className="min-w-32 text-center text-sm font-medium">{monthLabel(month)}</span>
          <button
            type="button"
            onClick={() => setMonth(shiftMonth(month, 1))}
            disabled={month >= lastMonth}
            aria-label="Next month"
            className="rounded-card px-2 py-1 text-ink-muted hover:bg-surface-2 disabled:opacity-30"
          >
            ›
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center" role="grid" aria-label={monthLabel(month)}>
        {WEEKDAYS.map((d, i) => (
          <div key={i} className="pb-1 text-xs text-ink-muted" aria-hidden>
            {d}
          </div>
        ))}
        {cells.map((day, i) => {
          if (!day) return <div key={`pad-${i}`} aria-hidden />;
          const inRange = day >= card.start && day <= card.today;
          const checked = inRange && checkins.has(day);
          const starred = inRange && stars.has(day);
          const isToday = day === card.today;
          const label = [
            new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "long", day: "numeric" }),
            !inRange ? (day > card.today ? "upcoming" : "before you joined") : null,
            checked ? "checked in" : null,
            starred ? "mission completed" : null,
          ]
            .filter(Boolean)
            .join(", ");
          return (
            <div key={day} role="gridcell" aria-label={label} className="flex justify-center py-0.5">
              <span
                className={`relative flex size-9 items-center justify-center rounded-full text-sm tabular-nums ${
                  checked ? "ring-2 ring-checkin" : ""
                } ${inRange ? "text-ink" : "text-ink-muted opacity-40"} ${isToday ? "bg-surface-2 font-semibold" : ""}`}
              >
                {Number(day.slice(8))}
                {starred && (
                  <svg viewBox="0 0 24 24" className="absolute -right-1 -top-1 size-3.5 text-star" aria-hidden>
                    <path
                      fill="currentColor"
                      d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z"
                    />
                  </svg>
                )}
              </span>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-4 text-xs text-ink-muted">
        <span className="flex items-center gap-1.5">
          <span className="size-3 rounded-full ring-2 ring-checkin" aria-hidden /> Checked in
        </span>
        <span className="flex items-center gap-1.5">
          <svg viewBox="0 0 24 24" className="size-3.5 text-star" aria-hidden>
            <path fill="currentColor" d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z" />
          </svg>
          Mission completed
        </span>
      </div>
    </Card>
  );
}
