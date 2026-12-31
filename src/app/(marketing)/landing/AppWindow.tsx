"use client";

import { useEffect, useRef } from "react";
import { ChevronsUpDown } from "lucide-react";
import { Logo } from "@/components/Logo";
import { BusinessBadge, CreateButtonBody, NavItemBody, StepItemBody, createButtonClass, navItemClass, tabClass } from "@/components/app/nav";
import { MODULE_GROUPS, OVERVIEW } from "@/components/business/modules";

const MODULES = [OVERVIEW, ...MODULE_GROUPS.flatMap((g) => g.modules)];

// The app itself, drawn for visitors: the same menu, tabs and views a client
// has inside, with a sample business. It is laid out at its real size and
// scaled down to the space it gets; on phones the menu is left out, as in the
// app. Only a picture: inert and hidden from screen readers, so whoever uses
// it says in words what it shows.
export function AppWindow({
  module,
  tab,
  width,
  menu = true,
  className = "",
  children,
}: {
  module: string;
  tab: string;
  width: number; // of the drawing, where there is room for the menu
  menu?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const mod = MODULES.find((m) => m.key === module) ?? OVERVIEW;

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => {
      const w = el.clientWidth < 480 ? 460 : width;
      const k = el.clientWidth / w;
      page.current?.style.setProperty("width", `${w}px`);
      page.current?.style.setProperty("height", `${el.clientHeight / k}px`);
      page.current?.style.setProperty("transform", `scale(${k})`);
      el.dataset.menu = String(menu && w === width);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [width, menu]);

  return (
    <div ref={box} inert aria-hidden data-menu={menu} className={`group/win relative overflow-hidden rounded-2xl border border-border-strong bg-background shadow-lg ${className}`}>
      <div ref={page} className="absolute top-0 left-0 flex origin-top-left" style={{ width, height: "100%" }}>
        <aside className="side-dark w-[262px] shrink-0 bg-surface px-3 py-4 group-data-[menu=false]/win:hidden">
          <Logo className="px-2" />
          <div className="mt-5 flex items-center gap-2.5 rounded-xl border border-border bg-surface-2 p-2.5">
            <BusinessBadge name="Clínica Dental Sonrisa" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">Clínica Dental Sonrisa</p>
              <p className="truncate text-xs text-faint">Clínica dental</p>
            </div>
            <ChevronsUpDown className="size-4 text-faint" />
          </div>
          <div className={`mt-3 ${createButtonClass}`}>
            <CreateButtonBody />
          </div>
          <div className="mt-4 space-y-1">
            {MODULES.map((m) => (
              <div key={m.key} className={navItemClass(m.key === mod.key)}>
                {m.step ? (
                  <StepItemBody mod={m} active={m.key === mod.key} last={m.step === 4} />
                ) : (
                  <NavItemBody icon={m.icon} active={m.key === mod.key}>
                    {m.label}
                  </NavItemBody>
                )}
              </div>
            ))}
          </div>
        </aside>
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex shrink-0 overflow-hidden border-b border-border bg-surface px-4">
            {mod.tabs.map((t) => (
              <span key={t.key} className={tabClass(t.key === tab)}>
                {t.label}
              </span>
            ))}
          </div>
          <div className="min-h-0 flex-1 overflow-hidden p-6 group-data-[menu=false]/win:p-5">{children}</div>
        </div>
      </div>
    </div>
  );
}
