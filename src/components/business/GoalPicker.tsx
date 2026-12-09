"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { Target } from "lucide-react";
import { createCampaignFromObjective } from "@/app/(app)/business/[id]/actions";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Field";

// "¿Qué quieres conseguir esta semana?" — the start of every campaign. The
// owner picks a goal (or writes one, ideally with a number) and Claude builds
// the whole campaign from the business profile and past results.
export function GoalPicker({ businessId, suggestions }: { businessId: string; suggestions: string[] }) {
  const [goal, setGoal] = useState("");
  return (
    <form action={createCampaignFromObjective.bind(null, businessId)} className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {suggestions.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setGoal(s)}
            className={`rounded-full border px-3 py-1 text-sm transition-colors ${
              goal === s ? "border-brand bg-brand/10 text-brand" : "border-border text-muted hover:border-brand hover:text-foreground"
            }`}
          >
            {s}
          </button>
        ))}
      </div>
      <Textarea
        name="goal"
        required
        rows={2}
        value={goal}
        onChange={(e) => setGoal(e.target.value)}
        placeholder="Ej. Conseguir 30 pedidos de hamburguesas esta semana"
      />
      <p className="text-xs text-muted">
        Si puedes, pon una cifra (pedidos, reservas, visitas): así medimos si la campaña la alcanza. Es una meta, no una
        promesa de resultados.
      </p>
      <Submit />
    </form>
  );
}

function Submit() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending}>
      <Target className="size-4" />
      {pending ? "Claude está armando la campaña..." : "Crear campaña completa"}
    </Button>
  );
}
