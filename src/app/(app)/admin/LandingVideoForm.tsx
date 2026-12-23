"use client";

import { useActionState } from "react";
import { saveLandingVideo } from "./actions";
import { FormField, Input } from "@/components/ui/Field";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";

const INITIAL: { error?: string; success?: boolean } = {};

export function LandingVideoForm({ value }: { value: string }) {
  const [state, action, pending] = useActionState(saveLandingVideo, INITIAL);
  return (
    <form action={action} className="space-y-3">
      <FormField
        label="Enlace del video"
        htmlFor="landing-video"
        hint="YouTube (puede ser “No listado”) o un enlace directo .mp4. Se ve arriba y en el celular de “¿Cómo se vería en tu negocio?”. Mientras esté vacío, la página dice que llega pronto."
      >
        <Input id="landing-video" name="url" type="url" defaultValue={value} placeholder="https://youtu.be/..." />
      </FormField>
      <Button type="submit" disabled={pending}>
        {pending ? "Guardando" : "Guardar video"}
      </Button>
      {state.error && <Notice tone="danger">{state.error}</Notice>}
      {state.success && <Notice tone="success">Listo. Ya se ve en la página de inicio.</Notice>}
    </form>
  );
}
