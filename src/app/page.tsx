import { Suspense } from "react";
import { DayView } from "@/components/today/DayView";
import { DaySkeleton } from "@/components/today/DaySkeleton";
import { formatDayLabel } from "@/lib/format";
import { getDayContext, getLatestCheckin, getTotalXp, listMissions, listUnfinishedBefore } from "@/lib/missions/server";
import { getPunchCard } from "@/lib/punch/server";
import { getOpenSession } from "@/lib/focus/server";
import { getWrapUpState } from "@/lib/reflection/server";
import { getDayXp } from "@/lib/xp/sync";
import { setupStepFor } from "@/lib/setup/steps";
import { getUnlockState } from "@/lib/unlocks/server";

export default function TodayPage({ searchParams }: PageProps<"/">) {
  return (
    <main className="flex flex-1 flex-col">
      {/* Everything below depends on the signed-in user, so it renders per request. */}
      <Suspense fallback={<DaySkeleton />}>
        <Day searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Day({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  const params = await searchParams;
  const view = params.day === "tomorrow" ? "tomorrow" : "today";

  const ctx = await getDayContext();
  const dayKey = view === "today" ? ctx.today : ctx.tomorrow;
  const [missions, totalXp, checkin, todayXp, focusSession, wrapUp, unfinished, punchCard, unlocks] = await Promise.all([
    listMissions(ctx, dayKey),
    getTotalXp(ctx),
    view === "today" ? getLatestCheckin(ctx, ctx.today) : Promise.resolve(null),
    view === "today" ? getDayXp(ctx, ctx.today) : Promise.resolve(null),
    getOpenSession(ctx),
    view === "today" ? getWrapUpState(ctx) : Promise.resolve(null),
    view === "today" ? listUnfinishedBefore(ctx, ctx.today) : Promise.resolve([]),
    view === "today" ? getPunchCard(ctx) : Promise.resolve(null),
    getUnlockState(ctx),
  ]);

  // The morning setup is required: it replaces Today until the check-in (§3). Tomorrow never shows it.
  const setupStep =
    view === "today"
      ? setupStepFor({ requested: params.step, checkedIn: checkin !== null, hasUnfinished: unfinished.length > 0 })
      : null;

  return (
    <DayView
      key={view}
      day={view}
      dayLabel={formatDayLabel(dayKey)}
      missions={missions}
      totalXp={totalXp}
      checkin={checkin}
      todayXp={todayXp}
      focusSession={focusSession && { taskId: focusSession.taskId, taskTitle: focusSession.taskTitle }}
      wrapUp={wrapUp}
      unfinished={unfinished}
      punchCard={punchCard}
      setupStep={setupStep}
      newUnlocks={unlocks.fresh.length > 0}
    />
  );
}
