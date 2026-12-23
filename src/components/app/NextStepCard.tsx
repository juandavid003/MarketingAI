import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { cn } from "@/components/ui/cn";
import { FLOW, moduleHref } from "@/components/business/modules";
import type { NextStep } from "@/lib/nextStep";
import { FlowLines } from "./FlowLines";

// First thing on the home: what to do now and, under it, the four steps of
// the flow with the current one marked.
export function NextStepCard({ businessId, step }: { businessId: string; step: NextStep }) {
  const cta = "inline-flex shrink-0 items-center gap-2 rounded-xl bg-white px-5 py-3 font-bold text-noche transition-colors hover:bg-brisa";
  const label = (
    <>
      {step.cta} <ArrowRight className="size-4" aria-hidden />
    </>
  );
  return (
    <section aria-labelledby="siguiente-paso" className="side-dark relative isolate overflow-hidden rounded-2xl bg-noche shadow-md">
      <FlowLines className="absolute inset-y-0 right-0 -z-10 h-full w-full sm:w-3/4" />
      <div className="flex flex-wrap items-end justify-between gap-5 p-5 sm:p-7">
        <div className="max-w-xl min-w-0">
          <p className="text-sm font-semibold text-brisa">Tu siguiente paso</p>
          <h2 id="siguiente-paso" className="mt-1.5 text-2xl leading-tight font-extrabold tracking-tight text-balance text-white sm:text-3xl">
            {step.title}
          </h2>
          <p className="mt-2 text-niebla/85">{step.text}</p>
        </div>
        {step.href.startsWith("#") ? (
          <a href={step.href} className={cta}>{label}</a>
        ) : (
          <Link href={`/business/${businessId}/${step.href}`} className={cta}>{label}</Link>
        )}
      </div>
      <ol className="grid grid-cols-2 gap-px border-t border-white/10 bg-white/10 lg:grid-cols-4">
        {FLOW.map((m) => {
          const here = m.step === step.stage;
          return (
            <li key={m.key}>
              <Link
                href={moduleHref(businessId, m)}
                aria-current={here ? "step" : undefined}
                className={cn("flex h-full items-center gap-3 px-4 py-3.5 transition-colors sm:px-5", here ? "bg-crepusculo" : "bg-noche/95 hover:bg-[#142949]")}
              >
                <span className={cn("grid size-9 shrink-0 place-items-center rounded-full", here ? "bg-brisa text-noche" : "bg-white/10 text-brisa")}>
                  <m.icon className="size-[18px]" aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="block font-bold text-white">
                    {m.step}. {m.label}
                  </span>
                  <span className="block text-xs text-niebla/80">{here ? "Aquí vas" : m.hint}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
