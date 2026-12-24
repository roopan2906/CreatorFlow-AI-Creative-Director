import { useRef } from "react";
import { ArrowUpRight, Camera, Clapperboard, Megaphone, Package } from "lucide-react";
import { PromptComposer, type PromptComposerHandle } from "./PromptComposer";

const suggestions = [
  {
    title: "Product Photography",
    description: "Clean, commercial product visuals",
    icon: Package,
    prompt:
      "Create a minimalist product photograph of a matte black coffee tumbler on a stone pedestal, soft studio lighting, premium commercial style, square format.",
  },
  {
    title: "Social Media Campaigns",
    description: "Platform-ready campaign concepts",
    icon: Camera,
    prompt:
      "Design an Instagram portrait advertisement for a luxury coffee brand, black and gold palette, cinematic mood, with space for headline text.",
  },
  {
    title: "Cinematic Artwork",
    description: "Atmospheric stories and film stills",
    icon: Clapperboard,
    prompt:
      "Create a cinematic wide shot of a solitary train crossing a violet desert at dusk, atmospheric fog, realistic film still.",
  },
  {
    title: "Brand Advertisements",
    description: "Polished visuals for a brand launch",
    icon: Megaphone,
    prompt:
      "Create a premium skincare brand advertisement with a glass serum bottle, soft beige background, elegant minimal art direction, portrait format.",
  },
];

interface WelcomeProps {
  onSend: (
    content: string,
    refineArtifactId: string | null,
    commandId?: string,
  ) => Promise<boolean>;
  isSending: boolean;
  error: string | null;
  onDismissError: () => void;
}

export function Welcome({ onSend, isSending, error, onDismissError }: WelcomeProps) {
  const composerRef = useRef<PromptComposerHandle>(null);

  return (
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-5xl flex-col justify-center px-5 py-12 sm:px-8 lg:min-h-screen lg:px-12">
      <div className="mb-9 max-w-3xl">
        <p className="mb-4 text-xs font-semibold tracking-[0.2em] text-violet-400 uppercase">
          From imagination to creation
        </p>
        <h1 className="text-4xl font-semibold tracking-tight text-balance text-zinc-50 sm:text-5xl lg:text-6xl">
          Your imagination starts here.
        </h1>
        <p className="mt-5 max-w-2xl text-base leading-7 text-zinc-400 sm:text-lg">
          Describe an idea, and let your creative agent bring it to life.
        </p>
      </div>

      <PromptComposer
        ref={composerRef}
        onSend={onSend}
        isSending={isSending}
        error={error}
        onDismissError={onDismissError}
      />

      <div className="mt-10">
        <p className="mb-4 text-xs font-medium tracking-wide text-ink-subtle">
          Start with a creative direction
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          {suggestions.map((suggestion) => {
            const Icon = suggestion.icon;
            return (
              <button
                key={suggestion.title}
                type="button"
                onClick={() => composerRef.current?.setPrompt(suggestion.prompt)}
                className="group rounded-2xl border border-zinc-800/90 bg-[#17171a] p-4 text-left transition-colors hover:border-zinc-700 hover:bg-[#1b1b1f] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400"
              >
                <span className="flex items-start justify-between gap-3">
                  <span className="rounded-xl border border-zinc-800 bg-zinc-900 p-2 text-violet-400">
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  <ArrowUpRight
                    className="size-4 text-zinc-700 transition-colors group-hover:text-zinc-400"
                    aria-hidden="true"
                  />
                </span>
                <span className="mt-4 block text-sm font-medium text-zinc-200">
                  {suggestion.title}
                </span>
                <span className="mt-1 block text-xs leading-5 text-ink-subtle">
                  {suggestion.description}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
