"use client";

import { useActionState } from "react";
import { uploadAndProcessVideo, type UploadVideoState } from "../../video-actions";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { Textarea } from "@/components/ui/Field";

const initialState: UploadVideoState = {};

export default function UploadVideoForm({ businessId }: { businessId: string }) {
  const [state, formAction, pending] = useActionState(
    uploadAndProcessVideo.bind(null, businessId),
    initialState
  );

  return (
    <form action={formAction} className="space-y-5">
      <div className="space-y-1">
        <label htmlFor="video" className="block text-sm font-medium">
          Video
        </label>
        <input
          id="video"
          name="video"
          type="file"
          accept="video/*"
          required
          className="block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-brand file:px-3 file:py-2 file:text-sm file:font-medium file:text-brand-foreground"
        />
      </div>

      <div className="space-y-1">
        <label htmlFor="spokenText" className="block text-sm font-medium">
          ¿Qué se dice en el video? (opcional)
        </label>
        <Textarea
          id="spokenText"
          name="spokenText"
          rows={3}
          maxLength={5000}
          placeholder="Pega o escribe lo que dices en el video. Lo usamos para los subtítulos y para que la IA entienda el mensaje."
        />
      </div>

      {state.error && (
        <Notice tone="danger">
          {state.error}
        </Notice>
      )}

      {pending && (
        <Notice tone="warning">
          Subiendo tu video — no cierres esta pestaña hasta que termine la subida. La edición
          con IA sigue después en segundo plano.
        </Notice>
      )}

      <Button type="submit" disabled={pending}>
        {pending ? "Subiendo..." : "Subir y editar con IA"}
      </Button>
    </form>
  );
}
