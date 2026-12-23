"use client";

import { useId, useRef, useSyncExternalStore } from "react";
import { cn } from "@/components/ui/cn";

// Shared controls of the landing page: tabs, single choice and slider, all
// usable with the keyboard and announced to screen readers.

const REDUCED = "(prefers-reduced-motion: reduce)";
export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    (notify) => {
      const mq = window.matchMedia(REDUCED);
      mq.addEventListener("change", notify);
      return () => mq.removeEventListener("change", notify);
    },
    () => window.matchMedia(REDUCED).matches,
    () => false
  );
}

export type TabItem<T extends string> = { id: T; label: string; icon?: React.ComponentType<{ className?: string }>; hint?: string };

// Arrow keys, Home and End move between tabs (WAI-ARIA tabs pattern). The
// panel is the caller's: spread `panelProps(base, value)` on it.
export function Tabs<T extends string>({
  base,
  label,
  items,
  value,
  onChange,
  className,
  tabClassName,
}: {
  base: string;
  label: string;
  items: TabItem<T>[];
  value: T;
  onChange: (id: T) => void;
  className?: string;
  tabClassName: (active: boolean) => string;
}) {
  const list = useRef<HTMLDivElement>(null);
  const move = (e: React.KeyboardEvent) => {
    const i = items.findIndex((t) => t.id === value);
    const last = items.length - 1;
    const next =
      e.key === "ArrowRight" || e.key === "ArrowDown" ? (i === last ? 0 : i + 1)
      : e.key === "ArrowLeft" || e.key === "ArrowUp" ? (i === 0 ? last : i - 1)
      : e.key === "Home" ? 0
      : e.key === "End" ? last
      : null;
    if (next == null) return;
    e.preventDefault();
    onChange(items[next].id);
    list.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus();
  };
  return (
    <div ref={list} role="tablist" aria-label={label} onKeyDown={move} className={className}>
      {items.map((t) => {
        const active = t.id === value;
        return (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`${base}-tab-${t.id}`}
            aria-selected={active}
            aria-controls={`${base}-panel`}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(t.id)}
            className={tabClassName(active)}
          >
            {t.icon && <t.icon className="size-5 shrink-0" aria-hidden />}
            <span>
              {t.label}
              {t.hint && <span className="block text-sm font-normal opacity-75">{t.hint}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export const panelProps = (base: string, value: string) => ({
  role: "tabpanel" as const,
  id: `${base}-panel`,
  "aria-labelledby": `${base}-tab-${value}`,
  tabIndex: 0,
});

// One choice out of a few: native radios, so the arrows work on their own.
export function Choice<T extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: {
  label: string;
  options: { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
  className?: string;
}) {
  const name = useId();
  return (
    <fieldset className={className}>
      <legend className="mb-2 text-sm font-semibold">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label
            key={o.id}
            className="press cursor-pointer rounded-lg border-2 border-border-strong bg-surface px-3.5 py-2 text-sm font-semibold select-none hover:border-foreground has-checked:border-foreground has-checked:bg-foreground has-checked:text-background has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand"
          >
            <input type="radio" name={name} value={o.id} checked={o.id === value} onChange={() => onChange(o.id)} className="sr-only" />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  format,
  onChange,
  inverted,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  format: (v: number) => string;
  onChange: (v: number) => void;
  inverted?: boolean; // on the blue panel
}) {
  const id = useId();
  return (
    <div>
      <div className="flex items-baseline justify-between gap-4">
        <label htmlFor={id} className={cn("text-sm font-medium", inverted ? "text-white" : "text-muted")}>
          {label}
        </label>
        <output htmlFor={id} className="shrink-0 text-lg font-bold tabular-nums">
          {format(value)}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={format(value)}
        onChange={(e) => onChange(Number(e.target.value))}
        className={cn("mai-range", inverted && "mai-range-inverted")}
        style={{ "--fill": `${((value - min) / (max - min)) * 100}%` } as React.CSSProperties}
      />
    </div>
  );
}
