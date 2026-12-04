"use client";

import { useState } from "react";
import { DAILY_BONUS_XP, daysToNextRunBonus, RUN_BONUS_DAYS, shiftMonth } from "@/engine";
import { Card, SectionLabel } from "@/components/ui";
import type { PunchCard as PunchCardData } from "@/lib/punch/server";
import { MonthGrid, monthLabel } from "@/components/MonthGrid";

const BONUS = DAILY_BONUS_XP.five_day_run;

/**
 * The punch card (§12.1): every day since signup. A blue circle marks a
 * morning check-in, a star marks a day with a completed mission. Completing
 * missions 5 days in a row earns a bonus.
 */
export function PunchCard({ card }: { card: PunchCardData }) {
  const firstMonth = card.start.slice(0, 7);
  const lastMonth = card.today.slice(0, 7);
  const [month, setMonth] = useState(lastMonth);
  const toNext = daysToNextRunBonus(card.run, RUN_BONUS_DAYS);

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

      <MonthGrid month={month} start={card.start} end={card.today} today={card.today} checkins={card.checkins} stars={card.stars} />
    </Card>
  );
}
