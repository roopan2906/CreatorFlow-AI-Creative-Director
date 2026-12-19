import {
  forwardRef,
  useImperativeHandle,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { MAX_PROMPT_LENGTH, type ArtifactView } from "@creatorflow/shared";
import { ArrowUp, Image, Info } from "lucide-react";
import { Alert, Button } from "../common";
import { getMediaUrlState } from "../../utils/media";

export interface PromptComposerHandle {
  setPrompt: (value: string) => void;
  focus: () => void;
}

interface PromptComposerProps {
  onSend: (
    content: string,
    refineArtifactId: string | null,
    commandId?: string,
  ) => Promise<boolean>;
  isSending: boolean;
  disabled?: boolean;
  blockedReason?: string | null;
  error?: string | null;
  onDismissError?: () => void;
  referenceArtifact?: ArtifactView | null;
}

export const PromptComposer = forwardRef<PromptComposerHandle, PromptComposerProps>(
  function PromptComposer(
    {
      onSend,
      isSending,
      disabled = false,
      blockedReason,
      error,
      onDismissError,
      referenceArtifact,
    },
    ref,
  ) {
    const [value, setValue] = useState("");
    const [useReference, setUseReference] = useState(true);
    const [attemptFailed, setAttemptFailed] = useState(false);
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const lastAttempt = useRef<{
      commandId: string;
      content: string;
      refineArtifactId: string | null;
    } | null>(null);

    useImperativeHandle(
      ref,
      () => ({
        setPrompt: (prompt) => {
          setValue(prompt);
          setAttemptFailed(false);
          lastAttempt.current = null;
          textareaRef.current?.focus();
        },
        focus: () => textareaRef.current?.focus(),
      }),
      [],
    );

    const submit = async () => {
      const content = value.trim();
      if (!content || disabled || isSending || blockedReason) {
        return;
      }

      const refineArtifactId =
        referenceArtifact && useReference && referenceImage ? referenceArtifact.id : null;
      const previous = lastAttempt.current;
      const commandId =
        previous?.content === content && previous.refineArtifactId === refineArtifactId
          ? previous.commandId
          : crypto.randomUUID();
      lastAttempt.current = { commandId, content, refineArtifactId };
      setAttemptFailed(false);
      const succeeded = await onSend(content, refineArtifactId, commandId);
      if (succeeded) {
        setValue("");
        lastAttempt.current = null;
      } else {
        setAttemptFailed(true);
      }
    };

    const handleSubmit = (event: FormEvent) => {
      event.preventDefault();
      void submit();
    };

    const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
      if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
        event.preventDefault();
        void submit();
      }
    };

    const referenceImage = referenceArtifact?.files.find(
      (file) => file.mimeType.startsWith("image/") && getMediaUrlState(file) === "valid",
    );

    return (
      <div className="w-full">
        <form
          onSubmit={handleSubmit}
          className="rounded-3xl border border-zinc-700/90 bg-[#1a1a1d] p-3 shadow-xl shadow-black/10 transition-colors focus-within:border-violet-600/80"
        >
          <label htmlFor="creative-prompt" className="sr-only">
            Describe your creative idea
          </label>
          <textarea
            ref={textareaRef}
            id="creative-prompt"
            value={value}
            onChange={(event) => {
              setValue(event.target.value);
              setAttemptFailed(false);
            }}
            onKeyDown={handleKeyDown}
            rows={3}
            maxLength={MAX_PROMPT_LENGTH}
            disabled={disabled || isSending}
            placeholder="Describe your idea, style, mood, format, and audience…"
            className="max-h-56 min-h-24 w-full resize-y rounded-2xl bg-transparent px-3 py-2 text-[15px] leading-7 text-zinc-100 outline-none placeholder:text-ink-subtle disabled:cursor-not-allowed disabled:opacity-60"
          />

          {referenceArtifact && referenceImage ? (
            <label className="mx-2 mb-3 flex cursor-pointer items-center gap-3 rounded-2xl border border-zinc-800 bg-zinc-950/40 p-3 text-xs text-zinc-400 hover:border-zinc-700">
              <input
                type="checkbox"
                checked={useReference}
                onChange={(event) => setUseReference(event.target.checked)}
                disabled={isSending}
                className="size-4 accent-violet-500"
              />
              <img
                src={referenceImage.url}
                alt=""
                className="size-9 rounded-lg border border-zinc-800 object-cover"
              />
              <span className="flex items-center gap-2">
                <Image className="size-4 text-violet-400" aria-hidden="true" />
                Use the latest image as a reference for this follow-up
              </span>
            </label>
          ) : null}

          <div className="flex items-end justify-between gap-3 px-2 pb-1">
            <div className="text-[11px] leading-5 text-ink-subtle">
              <p>Ctrl/⌘ + Enter to send</p>
              <p className={value.length >= MAX_PROMPT_LENGTH ? "text-amber-400" : ""}>
                {value.length.toLocaleString()} / {MAX_PROMPT_LENGTH.toLocaleString()}
              </p>
            </div>
            <Button
              type="submit"
              isLoading={isSending}
              disabled={disabled || !value.trim() || Boolean(blockedReason)}
              className="min-w-28 rounded-2xl"
            >
              {isSending ? "Preparing…" : attemptFailed ? "Resume request" : "Generate"}
              {!isSending ? <ArrowUp className="size-4" aria-hidden="true" /> : null}
            </Button>
          </div>
        </form>

        {blockedReason ? (
          <p
            className="mt-3 flex items-center justify-center gap-2 text-center text-xs leading-5 text-ink-subtle"
            role="status"
          >
            <Info className="size-3.5 shrink-0" aria-hidden="true" />
            {blockedReason}
          </p>
        ) : null}
        {error ? (
          <div className="mt-3">
            <Alert variant="error" onDismiss={onDismissError}>
              {error} {attemptFailed ? "Your command ID was preserved for a safe retry." : ""}
            </Alert>
          </div>
        ) : null}
      </div>
    );
  },
);
