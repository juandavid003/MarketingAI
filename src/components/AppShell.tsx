"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowRight, Users, LogOut, Plus, Menu, X, ChevronsUpDown, CreditCard } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { Logo } from "@/components/Logo";
import {
  FLOW,
  MODULE_GROUPS,
  OVERVIEW,
  activeLocation,
  moduleHref,
  nextTab,
  sameTabHref,
  tabHref,
  visibleTabs,
  type ModuleDef,
} from "@/components/business/modules";
import { CreateMenu } from "@/components/app/CreateMenu";
import { BusinessBadge, NavItemBody, StepItemBody, navItemClass, tabClass } from "@/components/app/nav";
import { FeedbackButton } from "@/components/FeedbackButton";
import { UsageMeter } from "@/components/UsageMeter";

type BusinessSummary = {
  id: string;
  name: string;
  industry: string;
  isDemo: boolean;
  role: "owner" | "manager";
  unpaid: boolean;
  expiresInDays: number | null;
};

// Remembered so /start (after login) opens the last business used.
const LAST_BUSINESS_COOKIE = "lastBusinessId";

export function AppShell({
  businesses,
  userEmail,
  isAdmin,
  canCreateBusiness,
  children,
}: {
  businesses: BusinessSummary[];
  userEmail: string;
  isAdmin: boolean;
  canCreateBusiness: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  const currentBusinessId = pathname.match(/^\/business\/([^/]+)/)?.[1] ?? null;
  const current = businesses.find((b) => b.id === currentBusinessId) ?? null;
  const location = activeLocation(pathname);
  const activeKey = location?.module.key ?? null;
  const role = current?.role;
  const tabs = location && currentBusinessId ? visibleTabs(location.module, role) : [];

  // What comes after this page; not on the detail pages inside a tab.
  const next = location && currentBusinessId && pathname === tabHref(currentBusinessId, location.tab) ? nextTab(location.tab) : null;

  // The open tab in sight when the row is wider than the screen.
  const tabRow = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const active = tabRow.current?.querySelector<HTMLElement>("[aria-current]");
    if (active && tabRow.current) tabRow.current.scrollLeft = active.offsetLeft - 48;
  }, [pathname]);

  useEffect(() => {
    if (currentBusinessId) {
      document.cookie = `${LAST_BUSINESS_COOKIE}=${currentBusinessId}; path=/; max-age=31536000; samesite=lax`;
    }
  }, [currentBusinessId]);

  // Close the mobile drawer on navigation.
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setMobileOpen(false);
  }

  return (
    <div className="flex min-h-full flex-1">
      {/* Mobile top bar */}
      <div className="fixed inset-x-0 top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-border bg-surface/90 px-4 backdrop-blur md:hidden">
        <Link href="/start" className="flex min-w-0 items-center gap-2">
          <Logo />
          {current && <span className="truncate text-sm font-medium text-muted">{current.name}</span>}
        </Link>
        <div className="flex shrink-0 items-center gap-1.5">
          {currentBusinessId && <CreateMenu businessId={currentBusinessId} compact />}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Abrir menú"
            className="grid size-9 place-items-center rounded-lg text-muted hover:bg-black/5 dark:hover:bg-white/5"
          >
            {mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>

      <aside
        className={`fixed inset-y-0 left-0 z-10 w-[264px] side-dark shrink-0 border-r border-border bg-surface pt-14 transition-transform md:sticky md:top-0 md:h-screen md:translate-x-0 md:pt-0 ${
          mobileOpen ? "translate-x-0 shadow-lg" : "-translate-x-full"
        }`}
      >
        <div className="flex h-full flex-col overflow-y-auto px-3 py-4">
          <Link href="/start" className="hidden items-center gap-2 px-2 pb-5 md:flex">
            <Logo />
          </Link>

          {businesses.length > 0 && (
            <div className="mb-3">
              <div className="relative rounded-xl border border-border bg-surface-2 p-2.5 transition-colors focus-within:border-brand hover:border-border-strong">
                <div className="flex items-center gap-2.5">
                  <BusinessBadge name={current?.name ?? "?"} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{current?.name ?? "Elige un negocio"}</p>
                    <p className="truncate text-xs text-faint">
                      {current
                        ? `${current.industry}${current.isDemo ? " · demo" : ""}${current.role === "manager" ? " · encargado" : ""}`
                        : `${businesses.length} negocios`}
                    </p>
                  </div>
                  <ChevronsUpDown className="size-4 shrink-0 text-faint" />
                </div>
                <label htmlFor="business-switcher" className="sr-only">
                  Negocio
                </label>
                <select
                  id="business-switcher"
                  value={currentBusinessId ?? ""}
                  onChange={(e) => {
                    // Stay in the same module when switching business.
                    if (e.target.value) {
                      const target = businesses.find((b) => b.id === e.target.value);
                      router.push(sameTabHref(e.target.value, location?.tab ?? null, target?.role));
                    }
                  }}
                  className="absolute inset-0 cursor-pointer opacity-0"
                >
                  {!currentBusinessId && <option value="">Selecciona un negocio</option>}
                  {businesses.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                      {b.isDemo ? " (demo)" : ""}
                      {b.unpaid ? " · pago pendiente" : ""}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {currentBusinessId && (
            <div className="mb-5 max-md:hidden">
              <CreateMenu businessId={currentBusinessId} />
            </div>
          )}

          <nav className="flex-1 space-y-5">
            {currentBusinessId ? (
              <>
                <div className="space-y-0.5">
                  <ModuleLink businessId={currentBusinessId} mod={OVERVIEW} role={role} active={activeKey === "overview"} />
                </div>
                {MODULE_GROUPS.map((group) => (
                  <div key={group.label}>
                    <p className="px-3 pb-1.5 text-xs font-semibold text-faint">{group.label}</p>
                    <div className="space-y-0.5">
                      {group.modules.map((mod) => (
                        <ModuleLink
                          key={mod.key}
                          businessId={currentBusinessId}
                          mod={mod}
                          role={role}
                          active={activeKey === mod.key}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </>
            ) : (
              businesses.length > 0 && <p className="px-2 text-sm text-muted">Elige un negocio para ver sus módulos.</p>
            )}

            {current && (
              <div className="space-y-0.5 border-t border-border pt-4">
                <NavLink
                  href={`/business/${current.id}/billing`}
                  icon={CreditCard}
                  active={pathname === `/business/${current.id}/billing`}
                >
                  Plan y créditos
                  {(current.unpaid || current.expiresInDays != null) && (
                    <span className="ml-1.5 inline-block size-2 rounded-full bg-amber-500 align-middle" aria-label="Pago pendiente" />
                  )}
                </NavLink>
              </div>
            )}

            {(canCreateBusiness || isAdmin) && (
              <div className="space-y-0.5 border-t border-border pt-4">
                {canCreateBusiness && (
                  <NavLink href="/onboarding" icon={Plus} active={pathname === "/onboarding"}>
                    Nuevo negocio
                  </NavLink>
                )}
                {isAdmin && (
                  <NavLink href="/admin" icon={Users} active={pathname === "/admin"}>
                    Clientes
                  </NavLink>
                )}
              </div>
            )}
          </nav>

          <div className="mt-4 space-y-2 border-t border-border pt-3">
            <FeedbackButton businessId={currentBusinessId} path={pathname} />
            <div className="flex items-center gap-2 rounded-lg px-2 py-1.5">
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-white/10 text-xs font-semibold text-muted">
                {userEmail.slice(0, 1).toUpperCase()}
              </span>
              <p className="min-w-0 flex-1 truncate text-xs text-muted">{userEmail}</p>
              <button
                type="button"
                title="Cerrar sesión"
                aria-label="Cerrar sesión"
                onClick={async () => {
                  await authClient.signOut();
                  router.push("/");
                  router.refresh();
                }}
                className="grid size-7 place-items-center rounded-md text-faint hover:bg-white/10 hover:text-white"
              >
                <LogOut className="size-4" />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {mobileOpen && (
        <button
          aria-label="Cerrar menú"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-[5] bg-black/30 backdrop-blur-[1px] md:hidden"
        />
      )}

      <div className="min-w-0 flex-1 pt-14 max-md:pb-20 md:pt-0">
        {currentBusinessId && location && (
          <header className="sticky top-14 z-[6] border-b border-border bg-surface md:top-0">
            <div className="mx-auto flex max-w-[76rem] items-center gap-3 px-4 md:px-8">
              <div ref={tabRow} className="no-scrollbar relative -ml-3 flex min-w-0 flex-1 items-center overflow-x-auto overflow-y-hidden">
                {tabs.length > 1 &&
                  tabs.map((tab) => {
                    const active = tab.key === location.tab.key;
                    return (
                      <Link
                        key={tab.key}
                        href={tabHref(currentBusinessId, tab)}
                        aria-current={active ? "page" : undefined}
                        className={tabClass(active)}
                      >
                        {tab.label}
                      </Link>
                    );
                  })}
                {tabs.length <= 1 && (
                  <span className="px-3 py-4 text-sm font-semibold">{location.module.label}</span>
                )}
              </div>
              <div className="shrink-0 py-2">
                <UsageMeter businessId={currentBusinessId} />
              </div>
            </div>
          </header>
        )}
        {current && (current.unpaid || current.expiresInDays != null) && !pathname.endsWith("/billing") && (
          <div className="border-b border-amber-200 bg-amber-50 px-6 py-2.5 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200">
            {current.unpaid
              ? `La suscripción de ${current.name} no está activa.`
              : `La suscripción de ${current.name} vence en ${current.expiresInDays} ${current.expiresInDays === 1 ? "día" : "días"}.`}{" "}
            <Link href={`/business/${current.id}/billing`} className="font-semibold underline underline-offset-2">
              {current.role === "owner" ? "Pagar ahora" : "Ver detalles"}
            </Link>
          </div>
        )}
        {children}
        {next && currentBusinessId && (
          <div className="mx-auto -mt-6 max-w-[76rem] px-4 pb-10 md:-mt-10 md:px-8">
            <Link
              href={tabHref(currentBusinessId, next.tab)}
              className="group flex items-center gap-4 rounded-xl border border-border bg-brand-soft p-4 transition-colors hover:border-brand/40"
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand text-sm font-extrabold text-brand-foreground">{next.module.step}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm text-muted">Después de esto</span>
                <span className="block font-bold tracking-tight">{next.label}</span>
              </span>
              <span className="text-sm font-semibold text-brand max-sm:hidden">{next.tab.label}</span>
              <ArrowRight className="size-5 shrink-0 text-brand transition-transform group-hover:translate-x-1" aria-hidden />
            </Link>
          </div>
        )}
      </div>

      {/* Phone: the flow always under the thumb. */}
      {currentBusinessId && (
        <nav aria-label="Tu flujo" className="fixed inset-x-0 bottom-0 z-[8] grid grid-cols-5 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] md:hidden">
          {[OVERVIEW, ...FLOW].map((mod) => {
            const active = activeKey === mod.key;
            return (
              <Link
                key={mod.key}
                href={moduleHref(currentBusinessId, mod, role)}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center gap-0.5 py-2 text-xs font-semibold ${active ? "text-brand" : "text-muted"}`}
              >
                <span className={`grid h-7 w-12 place-items-center rounded-full transition-colors ${active ? "bg-brand text-brand-foreground" : ""}`}>
                  <mod.icon className="size-5" aria-hidden />
                </span>
                {mod.label}
              </Link>
            );
          })}
        </nav>
      )}
    </div>
  );
}

function ModuleLink({
  businessId,
  mod,
  role,
  active,
}: {
  businessId: string;
  mod: ModuleDef;
  role: "owner" | "manager" | undefined;
  active: boolean;
}) {
  return (
    <Link href={moduleHref(businessId, mod, role)} aria-current={active ? "page" : undefined} className={navItemClass(active)}>
      {mod.step ? (
        <StepItemBody mod={mod} active={active} last={mod.step === FLOW.length} />
      ) : (
        <NavItemBody icon={mod.icon} active={active}>
          {mod.label}
        </NavItemBody>
      )}
    </Link>
  );
}

function NavLink({
  href,
  icon,
  active,
  children,
}: {
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={navItemClass(active)}
    >
      <NavItemBody icon={icon} active={active}>
        {children}
      </NavItemBody>
    </Link>
  );
}
