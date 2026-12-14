import Link from "next/link";
import { Logo } from "@/components/Logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-full w-full max-w-sm flex-1 flex-col justify-center px-6 py-16">
      <Link href="/" className="mb-8 self-start transition-opacity hover:opacity-80" aria-label="MarketingAI, ir al inicio">
        <Logo />
      </Link>
      {children}
    </main>
  );
}
