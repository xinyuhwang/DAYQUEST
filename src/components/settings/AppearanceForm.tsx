"use client";

import { useEffect, useOptimistic, useState, useTransition } from "react";
import { ACCENTS, TIMER_SKINS, unlockCode, type Appearance, type VariantKind } from "@/engine";
import { chooseVariant, markUnlocksSeen } from "@/app/actions/appearance";
import { TimerFace } from "@/components/focus/TimerFace";
import { Card, SectionLabel } from "@/components/ui";

interface Option {
  id: string;
  name: string;
  level: number;
}

/** Accent colors and timer skins; locked ones show their level (§11.3). */
export function AppearanceForm({
  appearance,
  unlocked,
  fresh,
  level,
}: {
  appearance: Appearance;
  /** Unlock codes the user has, e.g. "accent:sunlight" (defaults are always available). */
  unlocked: string[];
  /** Unlocks not seen in Settings before this visit. */
  fresh: string[];
  level: number;
}) {
  // Keep this visit's "New" tags even after saving re-renders the page.
  const [freshThisVisit] = useState(() => new Set(fresh));
  const [chosen, setChosen] = useOptimistic(appearance);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const have = new Set(unlocked);

  useEffect(() => {
    if (fresh.length > 0) void markUnlocksSeen();
    // Once per visit: later re-renders after saving shouldn't call it again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pick = (kind: VariantKind, id: string) =>
    startTransition(async () => {
      setError(null);
      setChosen({ ...chosen, [kind]: id });
      const previous = document.documentElement.dataset.accent;
      if (kind === "accent") document.documentElement.dataset.accent = id;
      const r = await chooseVariant(kind, id);
      if (!r.ok) {
        setError(r.error);
        if (kind === "accent") {
          if (previous) document.documentElement.dataset.accent = previous;
          else delete document.documentElement.dataset.accent;
        }
      }
    });

  const state = (kind: VariantKind, o: Option) => {
    const code = unlockCode({ kind, id: o.id });
    return { open: o.level <= 1 || have.has(code), isNew: freshThisVisit.has(code) };
  };

  return (
    <Card className="flex flex-col gap-5">
      <div>
        <SectionLabel>Appearance</SectionLabel>
        <p className="mt-1 text-sm text-ink-muted">New looks unlock as you level up. You&apos;re level {level}.</p>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">Accent color</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {ACCENTS.map((a) => {
            const s = state("accent", a);
            return (
              <Choice
                key={a.id}
                name="accent"
                label={a.name}
                checked={chosen.accent === a.id}
                open={s.open}
                isNew={s.isNew}
                level={a.level}
                onPick={() => pick("accent", a.id)}
              >
                <span className="block size-8 rounded-full border border-line" style={{ background: a.color }} aria-hidden />
              </Choice>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">Timer style</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {TIMER_SKINS.map((t) => {
            const s = state("timer", t);
            return (
              <Choice
                key={t.id}
                name="timer"
                label={t.name}
                checked={chosen.timer === t.id}
                open={s.open}
                isNew={s.isNew}
                level={t.level}
                onPick={() => pick("timer", t.id)}
              >
                <span className="grid h-28 place-items-center">
                  <TimerFace skin={t.id} progress={0.4} left={15 * 60_000} caption="of 25 min" preview />
                </span>
              </Choice>
            );
          })}
        </div>
      </fieldset>

      {error && (
        <p role="alert" className="text-sm text-warn">
          {error}
        </p>
      )}
    </Card>
  );
}

function Choice({
  name,
  label,
  checked,
  open,
  isNew,
  level,
  onPick,
  children,
}: {
  name: string;
  label: string;
  checked: boolean;
  open: boolean;
  isNew: boolean;
  level: number;
  onPick: () => void;
  children: React.ReactNode;
}) {
  return (
    <label
      className={`relative flex flex-col items-center gap-2 rounded-card border p-3 text-center text-sm transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent-ink ${
        checked ? "border-accent bg-accent-soft" : "border-line bg-surface"
      } ${open ? "cursor-pointer hover:border-accent" : "cursor-not-allowed"}`}
    >
      <input type="radio" name={name} checked={checked} disabled={!open} onChange={onPick} className="sr-only" />
      <span className={`block ${open ? "" : "opacity-40 grayscale"}`}>{children}</span>
      <span className="font-medium">{label}</span>
      {open ? (
        isNew && <span className="rounded-chip bg-accent px-2 py-0.5 text-xs font-medium text-on-accent">New</span>
      ) : (
        <span className="text-xs text-ink-muted">🔒 Level {level}</span>
      )}
    </label>
  );
}
