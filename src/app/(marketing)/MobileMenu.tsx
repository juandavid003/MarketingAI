"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";

// The site's menu on phones and tablets: the sections and the account.
export function MobileMenu({ items, signedIn }: { items: { href: string; label: string }[]; signedIn: boolean }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const path = usePathname();
  const [seen, setSeen] = useState(path);
  if (seen !== path) {
    setSeen(path);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const all = [...items, signedIn ? { href: "/start", label: "Mi cuenta" } : { href: "/login", label: "Iniciar sesión" }];
  return (
    <div className="lg:hidden">
      <button
        ref={button}
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls="menu"
        aria-label={open ? "Cerrar el menú" : "Abrir el menú"}
        className="press grid size-11 place-items-center rounded-lg border border-border-strong bg-surface"
      >
        {open ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 top-[65px] bg-noche/40" onClick={() => setOpen(false)} aria-hidden />
          <nav id="menu" aria-label="Menú" className="absolute inset-x-0 top-full border-b border-border bg-surface px-4 py-2 shadow-lg">
            {all.map((n) => (
              <Link key={n.href} href={n.href} onClick={() => setOpen(false)} className="block border-b border-border py-3.5 text-lg font-semibold last:border-0 hover:text-brand">
                {n.label}
              </Link>
            ))}
          </nav>
        </>
      )}
    </div>
  );
}
