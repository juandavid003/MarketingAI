"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Users, LogOut, Plus, Menu, X, ChevronsUpDown, CreditCard } from "lucide-react";
import { useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { Logo } from "@/components/Logo";
import {
  MODULE_GROUPS,
  OVERVIEW,
  activeLocation,
  moduleHref,
  sameTabHref,
  tabHref,
  visibleTabs,
  type ModuleDef,
} from "@/components/business/modules";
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
      <div className="fixed inset-x-0 top-0 z-20 flex h-14 items-center justify-between border-b border-border bg-surface/90 px-4 backdrop-blur md:hidden">
        <Link href="/start" className="flex min-w-0 items-center gap-2">
          <Logo />
          {current && <span className="truncate text-sm font-medium text-muted">{current.name}</span>}
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label="Abrir menú"
          className="grid size-9 place-items-center rounded-lg text-muted hover:bg-black/5 dark:hover:bg-white/5"
        >
          {mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>

      <aside
        className={`fixed inset-y-0 left-0 z-10 w-[264px] shrink-0 border-r border-border bg-surface pt-14 transition-transform md:sticky md:top-0 md:h-screen md:translate-x-0 md:pt-0 ${
          mobileOpen ? "translate-x-0 shadow-lg" : "-translate-x-full"
        }`}
      >
        <div className="flex h-full flex-col overflow-y-auto px-3 py-4">
          <Link href="/start" className="hidden items-center gap-2 px-2 pb-5 md:flex">
            <Logo />
          </Link>

          {businesses.length > 0 && (
            <div className="mb-5">
              <div className="relative rounded-xl border border-border bg-surface-2 p-2 shadow-xs transition-colors hover:border-border-strong">
                <div className="flex items-center gap-2.5">
                  <span className="brand-gradient grid size-9 shrink-0 place-items-center rounded-lg text-sm font-bold text-white">
                    {(current?.name ?? "?").slice(0, 1).toUpperCase()}
                  </span>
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

          <nav className="flex-1 space-y-6">
            {currentBusinessId ? (
              <>
                <div className="space-y-0.5">
                  <ModuleLink businessId={currentBusinessId} mod={OVERVIEW} role={role} active={activeKey === "overview"} />
                </div>
                {MODULE_GROUPS.map((group) => (
                  <div key={group.label}>
                    <p className="px-2.5 pb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-faint">{group.label}</p>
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
                  Suscripción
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
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-black/[0.06] text-xs font-semibold text-muted dark:bg-white/10">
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
                className="grid size-7 place-items-center rounded-md text-faint hover:bg-black/5 hover:text-foreground dark:hover:bg-white/5"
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

      <div className="min-w-0 flex-1 pt-14 md:pt-0">
        {currentBusinessId && location && (
          <header className="sticky top-14 z-[6] border-b border-border bg-background/85 backdrop-blur-md md:top-0">
            <div className="flex items-center gap-3 px-4 md:px-8">
              <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
                <span className="mr-2 hidden shrink-0 items-center gap-2 py-3 text-sm font-semibold lg:flex">
                  <location.module.icon className="size-4 text-brand" />
                  {location.module.label}
                </span>
                {tabs.length > 1 &&
                  tabs.map((tab) => {
                    const active = tab.key === location.tab.key;
                    return (
                      <Link
                        key={tab.key}
                        href={tabHref(currentBusinessId, tab)}
                        aria-current={active ? "page" : undefined}
                        className={`relative shrink-0 rounded-md px-3 py-3.5 text-sm font-medium transition-colors ${
                          active ? "text-foreground" : "text-muted hover:text-foreground"
                        }`}
                      >
                        {tab.label}
                        {active && <span className="brand-gradient absolute inset-x-2 -bottom-px h-0.5 rounded-full" />}
                      </Link>
                    );
                  })}
                {tabs.length <= 1 && (
                  <span className="py-3.5 text-sm font-semibold lg:hidden">{location.module.label}</span>
                )}
              </div>
              {role === "owner" && (
                <div className="shrink-0 py-2">
                  <UsageMeter businessId={currentBusinessId} />
                </div>
              )}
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
      </div>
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
    <NavLink href={moduleHref(businessId, mod, role)} icon={mod.icon} active={active} step={mod.step}>
      {mod.label}
    </NavLink>
  );
}

function NavLink({
  href,
  icon: Icon,
  active,
  step,
  children,
}: {
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  active: boolean;
  step?: number;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors ${
        active
          ? "bg-brand-soft text-brand"
          : "text-muted hover:bg-black/[0.04] hover:text-foreground dark:hover:bg-white/[0.05]"
      }`}
    >
      <Icon className={`size-4 shrink-0 ${active ? "text-brand" : "text-faint group-hover:text-foreground"}`} />
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {step != null && (
        <span
          className={`grid size-5 shrink-0 place-items-center rounded-full text-[10px] font-bold tabular-nums ${
            active ? "bg-brand text-brand-foreground" : "bg-black/[0.05] text-faint dark:bg-white/10"
          }`}
        >
          {step}
        </span>
      )}
    </Link>
  );
}
