import type { TimerSkinId } from "@/engine";

/** "MM:SS", rounded up so the clock reads 00:01 until time is really up. */
export function formatClock(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

interface FaceProps {
  /** 0 → 1, how much of the session has passed. */
  progress: number;
  /** Time left in ms. */
  left: number;
  /** Line under the clock ("of 25 min", "Paused", "break"). */
  caption: string;
  paused?: boolean;
  tone?: "accent" | "xp";
  /** A small static sample for Settings: no timer role, no live region. */
  preview?: boolean;
}

/** The focus countdown in the user's chosen timer skin (§11.3). */
export function TimerFace({ skin, ...props }: FaceProps & { skin: TimerSkinId }) {
  switch (skin) {
    case "bar":
      return <BarFace {...props} />;
    case "flip":
      return <FlipFace {...props} />;
    case "hourglass":
      return <HourglassFace {...props} />;
    default:
      return <RingFace {...props} />;
  }
}

const clamp = (p: number) => Math.min(1, Math.max(0, p));
const color = (tone: FaceProps["tone"]) => (tone === "xp" ? "var(--xp)" : "var(--accent)");

function Clock({ left, preview, className }: { left: number; preview?: boolean; className: string }) {
  return preview ? (
    <span className={className} aria-hidden>
      {formatClock(left)}
    </span>
  ) : (
    <span className={className} role="timer" aria-live="off">
      {formatClock(left)}
    </span>
  );
}

function Caption({ caption, preview }: { caption: string; preview?: boolean }) {
  return <span className={preview ? "text-[10px] text-ink-muted" : "text-sm text-ink-muted"}>{caption}</span>;
}

function RingFace({ progress, left, caption, paused = false, tone = "accent", preview }: FaceProps) {
  const r = 88;
  const c = 2 * Math.PI * r;
  return (
    <div className={`relative grid place-items-center ${preview ? "size-24" : "size-56"}`}>
      <svg viewBox="0 0 200 200" className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx="100" cy="100" r={r} fill="none" stroke="var(--surface-2)" strokeWidth="10" />
        <circle
          cx="100"
          cy="100"
          r={r}
          fill="none"
          stroke={color(tone)}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - clamp(progress))}
          opacity={paused ? 0.4 : 1}
          className="transition-[stroke-dashoffset] duration-300"
        />
      </svg>
      <div className="relative flex flex-col items-center gap-1">
        <Clock left={left} preview={preview} className={`font-semibold tabular-nums ${preview ? "text-lg" : "text-5xl"}`} />
        <Caption caption={caption} preview={preview} />
      </div>
    </div>
  );
}

function BarFace({ progress, left, caption, paused = false, tone = "accent", preview }: FaceProps) {
  return (
    <div className={`flex flex-col items-center gap-3 ${preview ? "w-24 py-5" : "w-64 py-10"}`}>
      <Clock left={left} preview={preview} className={`font-light tabular-nums tracking-tight ${preview ? "text-xl" : "text-7xl"}`} />
      <div className={`w-full overflow-hidden rounded-chip bg-surface-2 ${preview ? "h-1" : "h-1.5"}`} aria-hidden>
        <div
          className="h-full rounded-chip transition-[width] duration-300"
          style={{ width: `${clamp(progress) * 100}%`, background: color(tone), opacity: paused ? 0.4 : 1 }}
        />
      </div>
      <Caption caption={caption} preview={preview} />
    </div>
  );
}

function FlipFace({ left, caption, paused = false, preview }: FaceProps) {
  const text = formatClock(left);
  return (
    <div className={`flex flex-col items-center gap-3 ${preview ? "py-5" : "py-10"}`}>
      {/* The tiles are decoration; the timer role carries the readable text. */}
      {!preview && (
        <span className="sr-only" role="timer" aria-live="off">
          {text}
        </span>
      )}
      <div className={`flex items-center ${preview ? "gap-0.5" : "gap-1.5"} ${paused ? "opacity-50" : ""}`} aria-hidden>
        {text.split("").map((ch, i) =>
          ch === ":" ? (
            <span key={i} className={`font-semibold text-ink-muted ${preview ? "text-sm" : "text-4xl"}`}>
              :
            </span>
          ) : (
            <span
              key={`${i}-${ch}`}
              className={`relative grid place-items-center rounded-lg bg-ink font-semibold tabular-nums text-surface shadow-card motion-safe:animate-[flip_0.3s_ease-out] ${
                preview ? "h-8 w-6 shrink-0 text-base" : "h-20 w-14 shrink-0 text-5xl"
              }`}
            >
              {ch}
              <span className="absolute inset-x-0 top-1/2 h-px bg-surface/25" />
            </span>
          ),
        )}
      </div>
      <Caption caption={caption} preview={preview} />
    </div>
  );
}

function HourglassFace({ progress, left, caption, paused = false, tone = "accent", preview }: FaceProps) {
  const p = clamp(progress);
  // Sand areas: the top bulb empties from its surface down, the bottom fills up.
  const topY = 20 + 70 * p;
  const bottomY = 170 - 70 * p;
  const fill = color(tone);
  return (
    <div className={`flex items-center ${preview ? "gap-2 py-2" : "gap-6 py-4"}`}>
      <svg viewBox="0 0 120 190" className={preview ? "h-20" : "h-52"} aria-hidden>
        <defs>
          <clipPath id={preview ? "hg-top-p" : "hg-top"}>
            <path d="M22 20 H98 C98 55 70 75 60 95 C50 75 22 55 22 20 Z" />
          </clipPath>
          <clipPath id={preview ? "hg-bottom-p" : "hg-bottom"}>
            <path d="M60 95 C70 115 98 135 98 170 H22 C22 135 50 115 60 95 Z" />
          </clipPath>
        </defs>
        <g opacity={paused ? 0.4 : 1}>
          <rect
            x="0"
            y={topY}
            width="120"
            height={95 - topY}
            fill={fill}
            clipPath={`url(#${preview ? "hg-top-p" : "hg-top"})`}
            className="transition-all duration-300"
          />
          <rect
            x="0"
            y={bottomY}
            width="120"
            height={170 - bottomY}
            fill={fill}
            clipPath={`url(#${preview ? "hg-bottom-p" : "hg-bottom"})`}
            className="transition-all duration-300"
          />
          {!paused && p > 0 && p < 1 && <line x1="60" y1="95" x2="60" y2={bottomY} stroke={fill} strokeWidth="2" />}
        </g>
        <path
          d="M22 20 H98 C98 55 70 75 60 95 C70 115 98 135 98 170 H22 C22 135 50 115 60 95 C50 75 22 55 22 20 Z"
          fill="none"
          stroke="var(--ink-muted)"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <rect x="12" y="10" width="96" height="10" rx="4" fill="var(--ink-muted)" />
        <rect x="12" y="170" width="96" height="10" rx="4" fill="var(--ink-muted)" />
      </svg>
      <div className="flex flex-col items-start gap-1">
        <Clock left={left} preview={preview} className={`font-semibold tabular-nums ${preview ? "text-base" : "text-4xl"}`} />
        <Caption caption={caption} preview={preview} />
      </div>
    </div>
  );
}
