import type { CreativeDirection } from "@creatorflow/shared";
import { Lightbulb } from "lucide-react";

const fields: Array<{ key: keyof CreativeDirection; label: string }> = [
  { key: "contentType", label: "Content" },
  { key: "subject", label: "Subject" },
  { key: "visualStyle", label: "Visual style" },
  { key: "colourDirection", label: "Colour direction" },
  { key: "mood", label: "Mood" },
  { key: "aspectRatio", label: "Aspect ratio" },
  { key: "targetPlatform", label: "Target platform" },
];

export function CreativeDirectionCard({ direction }: { direction: CreativeDirection | null }) {
  const visibleFields = fields.filter((field) => direction?.[field.key]);
  if (!direction || visibleFields.length === 0) {
    return null;
  }

  return (
    <details className="group rounded-2xl border border-violet-900/50 bg-violet-950/10 p-4">
      <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-medium text-violet-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-400">
        <Lightbulb className="size-4" aria-hidden="true" />
        Creative direction
        <span className="rounded-full border border-violet-900/70 px-2 py-0.5 text-[10px] font-normal text-violet-400">
          Agent-provided
        </span>
      </summary>
      <dl className="mt-4 grid gap-3 sm:grid-cols-2">
        {visibleFields.map((field) => (
          <div key={field.key} className="rounded-xl bg-zinc-950/40 p-3">
            <dt className="text-[11px] tracking-wide text-ink-subtle uppercase">{field.label}</dt>
            <dd className="mt-1 text-sm text-zinc-300">{direction[field.key]}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
