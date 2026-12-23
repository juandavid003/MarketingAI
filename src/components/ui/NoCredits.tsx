import Link from "next/link";
import { formatCredits } from "@/lib/plan";

// Next to a button that needs more credits than there are.
export function NoCredits({ businessId, leftUsd }: { businessId: string; leftUsd: number }) {
  return (
    <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
      Te quedan {formatCredits(leftUsd)} créditos y no alcanzan.{" "}
      <Link href={`/business/${businessId}/billing#creditos`} className="font-semibold underline underline-offset-2">
        Recargar créditos →
      </Link>
    </p>
  );
}
