const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];
const STAR_PATH = "M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z";

/** "2026-11" → "November 2026" */
export const monthLabel = (month: string) =>
  new Date(`${month}-15T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "long", year: "numeric" });

/**
 * One month of the punch card (§12.1): a blue circle for a check-in, a star
 * for a day with a completed mission. Days outside `start`–`end` are dimmed.
 */
export function MonthGrid({
  month,
  start,
  end,
  today,
  checkins,
  stars,
}: {
  /** "YYYY-MM" */
  month: string;
  start: string;
  end: string;
  today: string;
  checkins: string[];
  stars: string[];
}) {
  const checked = new Set(checkins);
  const starred = new Set(stars);
  const [y, m] = month.split("-").map(Number);
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells: (string | null)[] = [
    ...Array<null>(new Date(Date.UTC(y, m - 1, 1)).getUTCDay()).fill(null),
    ...Array.from({ length: days }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`),
  ];

  return (
    <>
      <div className="grid grid-cols-7 gap-1 text-center" role="grid" aria-label={monthLabel(month)}>
        {WEEKDAYS.map((d, i) => (
          <div key={i} className="pb-1 text-xs text-ink-muted" aria-hidden>
            {d}
          </div>
        ))}
        {cells.map((day, i) => {
          if (!day) return <div key={`pad-${i}`} aria-hidden />;
          const inRange = day >= start && day <= end;
          const isChecked = inRange && checked.has(day);
          const isStarred = inRange && starred.has(day);
          const label = [
            new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "long", day: "numeric" }),
            !inRange ? (day > end ? "upcoming" : "before you joined") : null,
            isChecked ? "checked in" : null,
            isStarred ? "mission completed" : null,
          ]
            .filter(Boolean)
            .join(", ");
          return (
            <div key={day} role="gridcell" aria-label={label} className="flex justify-center py-0.5">
              <span
                className={`relative flex size-9 items-center justify-center rounded-full text-sm tabular-nums ${
                  isChecked ? "ring-2 ring-checkin" : ""
                } ${inRange ? "text-ink" : "text-ink-muted opacity-40"} ${day === today ? "bg-surface-2 font-semibold" : ""}`}
              >
                {Number(day.slice(8))}
                {isStarred && (
                  <svg viewBox="0 0 24 24" className="absolute -right-1 -top-1 size-3.5 text-star" aria-hidden>
                    <path fill="currentColor" d={STAR_PATH} />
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
            <path fill="currentColor" d={STAR_PATH} />
          </svg>
          Mission completed
        </span>
      </div>
    </>
  );
}
