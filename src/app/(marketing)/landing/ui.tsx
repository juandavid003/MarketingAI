"use client";

import { useRef, useSyncExternalStore } from "react";

// Shared controls of the landing page: tabs, usable
// with the keyboard and announced to screen readers.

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
