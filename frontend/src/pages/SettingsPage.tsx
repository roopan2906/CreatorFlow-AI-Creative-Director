import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import type { AspectRatioSetting, WorkspaceSettings } from "@creatorflow/shared";
import { Database, SlidersHorizontal, Trash2 } from "lucide-react";
import { Alert, Button, ConfirmDialog, LoadingState } from "../components/common";
import type { useSettings } from "../hooks/useSettings";
import { getErrorMessage } from "../services/api";

const aspectRatios: Array<{ value: AspectRatioSetting; label: string }> = [
  { value: "auto", label: "Let the agent decide" },
  { value: "1:1", label: "1:1 · Square" },
  { value: "16:9", label: "16:9 · Landscape" },
  { value: "9:16", label: "9:16 · Portrait" },
  { value: "4:3", label: "4:3 · Classic" },
  { value: "3:4", label: "3:4 · Portrait" },
];

function GenerationSettingsForm({
  initialSettings,
  onSave,
  onSuccess,
  onError,
}: {
  initialSettings: WorkspaceSettings;
  onSave: (settings: WorkspaceSettings) => Promise<WorkspaceSettings>;
  onSuccess: () => void;
  onError: (message: string | null) => void;
}) {
  const [draft, setDraft] = useState(initialSettings);
  const [saving, setSaving] = useState(false);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    onError(null);
    try {
      await onSave(draft);
      onSuccess();
    } catch (saveError) {
      onError(getErrorMessage(saveError));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="rounded-3xl border border-zinc-800 bg-[#17171a] p-6 sm:p-8">
      <div className="flex items-center gap-3">
        <SlidersHorizontal className="size-5 text-violet-400" aria-hidden="true" />
        <h2 className="text-lg font-semibold text-zinc-100">Generation preferences</h2>
      </div>

      <label className="mt-7 block text-sm font-medium text-zinc-300" htmlFor="aspect-ratio">
        Default aspect ratio
      </label>
      <select
        id="aspect-ratio"
        value={draft.defaultAspectRatio}
        onChange={(event) =>
          setDraft((current) => ({
            ...current,
            defaultAspectRatio: event.target.value as AspectRatioSetting,
          }))
        }
        className="mt-3 min-h-11 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-sm text-zinc-200 outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-950"
      >
        {aspectRatios.map((ratio) => (
          <option key={ratio.value} value={ratio.value}>
            {ratio.label}
          </option>
        ))}
      </select>
      <p className="mt-2 text-xs leading-5 text-ink-subtle">
        Passed as the agent request’s aspect-ratio preference. The agent and selected model remain
        responsible for the final output.
      </p>

      <label className="mt-6 flex cursor-pointer items-start gap-3 rounded-2xl border border-zinc-800 bg-zinc-950/30 p-4">
        <input
          type="checkbox"
          checked={draft.creativeDirection}
          onChange={(event) =>
            setDraft((current) => ({ ...current, creativeDirection: event.target.checked }))
          }
          className="mt-1 size-4 accent-violet-500"
        />
        <span>
          <span className="block text-sm font-medium text-zinc-200">Creative Director Mode</span>
          <span className="mt-1 block text-xs leading-5 text-ink-subtle">
            Ask the agent for explicit art direction. Only valid direction returned by the agent is
            displayed; missing values are never fabricated.
          </span>
        </span>
      </label>

      <label className="mt-3 flex cursor-pointer items-start gap-3 rounded-2xl border border-zinc-800 bg-zinc-950/30 p-4">
        <input
          type="checkbox"
          checked={draft.reduceMotion}
          onChange={(event) =>
            setDraft((current) => ({ ...current, reduceMotion: event.target.checked }))
          }
          className="mt-1 size-4 accent-violet-500"
        />
        <span>
          <span className="block text-sm font-medium text-zinc-200">Reduce interface motion</span>
          <span className="mt-1 block text-xs leading-5 text-ink-subtle">
            Minimize nonessential transitions and loading animation in this browser.
          </span>
        </span>
      </label>

      <div className="mt-7 flex justify-end border-t border-zinc-800 pt-5">
        <Button type="submit" isLoading={saving}>
          Save settings
        </Button>
      </div>
    </form>
  );
}

export function SettingsPage({
  onClearHistory,
  settingsController,
}: {
  onClearHistory: () => Promise<void>;
  settingsController: ReturnType<typeof useSettings>;
}) {
  const navigate = useNavigate();
  const { settings, loading, error: loadError, updateSettings } = settingsController;
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);

  const clearHistory = async () => {
    setClearing(true);
    setError(null);
    try {
      await onClearHistory();
      setConfirmClear(false);
      navigate("/");
    } catch (clearError) {
      setError(getErrorMessage(clearError));
      setConfirmClear(false);
    } finally {
      setClearing(false);
    }
  };

  return (
    <div className="mx-auto min-h-screen w-full max-w-4xl px-5 py-10 sm:px-8 lg:px-12 lg:py-14">
      <p className="text-xs font-semibold tracking-[0.18em] text-violet-400 uppercase">
        Workspace preferences
      </p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight text-zinc-50 sm:text-4xl">
        Settings
      </h1>
      <p className="mt-3 text-sm leading-6 text-zinc-400">
        Settings apply to new requests in this guest workspace. They do not alter artifacts already
        generated.
      </p>

      <div className="mt-8 space-y-5">
        {loadError ? <Alert variant="error">{loadError}</Alert> : null}
        {error ? (
          <Alert variant="error" onDismiss={() => setError(null)}>
            {error}
          </Alert>
        ) : null}
        {message ? (
          <Alert variant="success" onDismiss={() => setMessage(null)}>
            {message}
          </Alert>
        ) : null}
        {loading ? <LoadingState label="Loading settings…" /> : null}

        {!loading ? (
          <GenerationSettingsForm
            key={JSON.stringify(settings)}
            initialSettings={settings}
            onSave={updateSettings}
            onSuccess={() => {
              setError(null);
              setMessage("Settings saved for this guest workspace.");
            }}
            onError={(value) => {
              setError(value);
              setMessage(null);
            }}
          />
        ) : null}

        <section className="rounded-3xl border border-zinc-800 bg-[#17171a] p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <Database className="size-5 text-violet-400" aria-hidden="true" />
            <h2 className="text-lg font-semibold text-zinc-100">Local conversation history</h2>
          </div>
          <p className="mt-3 text-sm leading-6 text-zinc-400">
            Conversations and settings are stored in the backend’s local JSON repository and scoped
            to this browser’s guest cookie. Clearing history permanently removes this guest’s
            conversations, saved commands, and artifacts from that repository.
          </p>
          <Button variant="danger" className="mt-5" onClick={() => setConfirmClear(true)}>
            <Trash2 className="size-4" aria-hidden="true" />
            Clear local history
          </Button>
        </section>
      </div>

      <ConfirmDialog
        open={confirmClear}
        title="Clear local history?"
        description="This permanently deletes all conversations and generated-artifact records for this guest workspace. Download any media you want to keep first. This cannot be undone."
        confirmLabel="Clear history"
        isLoading={clearing}
        onConfirm={() => void clearHistory()}
        onCancel={() => setConfirmClear(false)}
      />
    </div>
  );
}
