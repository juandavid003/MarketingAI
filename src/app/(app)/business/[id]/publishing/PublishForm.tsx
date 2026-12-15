"use client";

import { useState } from "react";
import { Sparkles, Wand2, Check } from "lucide-react";
import { Select, Textarea, Label, Input } from "@/components/ui/Field";
import { Button } from "@/components/ui/Button";
import { NetworkIcon, type Network } from "@/components/NetworkIcon";
import { WhenField } from "./WhenField";

export type PublishVersion = { id: string; label: string };
export type PublishAsset = {
  id: string;
  title: string;
  versions: PublishVersion[];
  // Per network (instagram, facebook, tiktok, youtube, other): the text to
  // paste, whether Claude wrote it or it was adapted for free, and the best
  // format of this video for that network.
  copy: Record<string, { text: string; title: string; source: "claude" | "auto"; bestVersionId: string | null }>;
};
export type PublishDestination = { value: string; label: string; platform: string; disabled?: boolean; account?: string };

const LIMITS: Record<string, number> = { instagram: 2200, facebook: 5000, tiktok: 2200, youtube: 5000, other: 2200 };
const NAMES: Record<string, string> = {
  instagram: "Instagram",
  facebook: "Facebook",
  tiktok: "TikTok",
  youtube: "YouTube Shorts",
  other: "otra red",
};

// Choose the video and where it goes: the text and the format adapt to that
// network on their own — no AI call, no cost. The owner can still edit.
export function PublishForm({
  action,
  businessName,
  assets,
  destinations,
  automatic,
  manual,
  defaultVersionId,
  defaultCaption,
  defaultAt,
  planItemId,
}: {
  action: (formData: FormData) => void | Promise<void>;
  businessName: string;
  assets: PublishAsset[];
  destinations: PublishDestination[]; // automatic first, then manual
  automatic: number; // how many of `destinations` are automatic
  manual: number;
  defaultVersionId: string;
  defaultCaption: string; // from the calendar, if any
  defaultAt: string;
  planItemId: string | null;
}) {
  const [versionId, setVersionId] = useState(defaultVersionId);
  const [destination, setDestination] = useState("");
  const [caption, setCaption] = useState(defaultCaption);
  const [edited, setEdited] = useState(Boolean(defaultCaption));
  const [formatNote, setFormatNote] = useState<string | null>(null);

  const asset = assets.find((a) => a.versions.some((v) => v.id === versionId)) ?? null;
  const chosen = destinations.find((d) => d.value === destination) ?? null;
  const platform = chosen?.platform ?? null;
  const adapted = asset && platform ? asset.copy[platform] : null;
  const limit = LIMITS[platform ?? "other"];

  function apply(nextVersionId: string, nextDestination: string) {
    const a = assets.find((x) => x.versions.some((v) => v.id === nextVersionId));
    const p = destinations.find((d) => d.value === nextDestination)?.platform;
    if (!a || !p) return;
    // The format that fits this network best, when the video has it.
    const best = a.copy[p]?.bestVersionId;
    if (best && best !== nextVersionId) {
      setVersionId(best);
      setFormatNote(`Cambiamos al formato ${a.versions.find((v) => v.id === best)?.label ?? ""}, el mejor para ${NAMES[p]}.`);
    } else {
      setFormatNote(null);
    }
    if (!edited && a.copy[p]) setCaption(a.copy[p].text);
  }

  return (
    <form action={action} className="mt-4 space-y-4 text-sm">
      {planItemId && <input type="hidden" name="planItemId" value={planItemId} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="publish-version">Video</Label>
          <Select
            id="publish-version"
            name="versionId"
            required
            value={versionId}
            onChange={(e) => {
              setVersionId(e.target.value);
              setFormatNote(null);
              const a = assets.find((x) => x.versions.some((v) => v.id === e.target.value));
              if (!edited && a && platform && a.copy[platform]) setCaption(a.copy[platform].text);
            }}
          >
            <option value="" disabled>
              Elige un video y formato
            </option>
            {assets.map((a) => (
              <optgroup key={a.id} label={a.title}>
                {a.versions.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </Select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="publish-destination">Dónde</Label>
          <Select
            id="publish-destination"
            name="destination"
            required
            value={destination}
            onChange={(e) => {
              setDestination(e.target.value);
              apply(versionId, e.target.value);
            }}
          >
            <option value="" disabled>
              Elige el destino
            </option>
            {automatic > 0 && (
              <optgroup label="Publicación automática">
                {destinations.slice(0, automatic).map((d) => (
                  <option key={d.value} value={d.value} disabled={d.disabled}>
                    {d.label}
                  </option>
                ))}
              </optgroup>
            )}
            {manual > 0 && (
              <optgroup label="Recordatorio (lo publicas tú)">
                {destinations.slice(automatic).map((d) => (
                  <option key={d.value} value={d.value} disabled={d.disabled}>
                    {d.label}
                  </option>
                ))}
              </optgroup>
            )}
          </Select>
        </div>
      </div>

      {chosen?.account && (
        <div className="flex items-center gap-3 rounded-xl border border-green-600/25 bg-green-500/5 p-3">
          <NetworkIcon network={chosen.platform as Network} className="size-9" />
          <p className="min-w-0">
            <span className="block text-xs text-muted">Se publicará en la cuenta de {businessName}</span>
            <span className="block truncate font-semibold">{chosen.account}</span>
          </p>
        </div>
      )}

      {formatNote && (
        <p className="flex items-center gap-1.5 text-xs text-muted">
          <Check className="size-3.5 text-green-600" /> {formatNote}
        </p>
      )}

      <div className="space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Label htmlFor="publish-caption">Texto de la publicación</Label>
          {adapted && !edited && (
            <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2 py-0.5 text-xs font-medium text-brand">
              {adapted.source === "claude" ? <Sparkles className="size-3" /> : <Wand2 className="size-3" />}
              {adapted.source === "claude"
                ? `Escrito por Claude para ${NAMES[platform!]}`
                : `Adaptado para ${NAMES[platform!]} · sin costo de IA`}
            </span>
          )}
          {adapted && edited && (
            <button
              type="button"
              onClick={() => {
                setCaption(adapted.text);
                setEdited(false);
              }}
              className="text-xs font-medium text-brand hover:underline"
            >
              Usar el texto adaptado para {NAMES[platform!]}
            </button>
          )}
        </div>
        {platform === "youtube" && (
          <div className="space-y-1">
            <Label htmlFor="publish-title">Título para YouTube</Label>
            <Input
              id="publish-title"
              name="title"
              key={`${asset?.id ?? ""}-${destination}`}
              defaultValue={adapted?.title ?? ""}
              maxLength={100}
              placeholder="Si lo dejas vacío usamos la primera línea del texto · se agrega #Shorts"
            />
          </div>
        )}
        <Textarea
          id="publish-caption"
          name="caption"
          rows={7}
          required
          value={caption}
          onChange={(e) => {
            setCaption(e.target.value);
            setEdited(true);
          }}
          placeholder="Elige el video y el destino: el texto se adapta solo a esa red."
        />
        <p className={`text-right text-xs tabular-nums ${caption.length > limit ? "text-red-600" : "text-faint"}`}>
          {caption.length.toLocaleString("es")} / {limit.toLocaleString("es")}
          {caption.length > limit && " · se recortará al publicar"}
        </p>
      </div>

      <WhenField defaultAt={defaultAt} />
      <Button type="submit">Guardar publicación</Button>
    </form>
  );
}
