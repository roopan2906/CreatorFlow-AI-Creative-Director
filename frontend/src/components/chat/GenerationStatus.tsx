import { isSnapshotStopped, type AgentSnapshotView } from "@creatorflow/shared";
import { CircleAlert, LoaderCircle, Square } from "lucide-react";
import { Button } from "../common";

interface GenerationStatusProps {
  snapshot: AgentSnapshotView;
  reconnecting: boolean;
  cancelling: boolean;
  onCancel?: () => void;
}

export function GenerationStatus({
  snapshot,
  reconnecting,
  cancelling,
  onCancel,
}: GenerationStatusProps) {
  const activeOperation = snapshot.operations.find(
    (operation) => operation.status === "queued" || operation.status === "in_progress",
  );
  const operationFailure = snapshot.operations.find((operation) => operation.error);
  let label = "Agent processing";
  let detail = `Response phase: ${snapshot.phase.replaceAll("_", " ")}`;

  if (reconnecting) {
    label = "Reconnecting to the agent…";
    detail = "Local observation disconnected. Generation may still be running.";
  } else if (snapshot.pendingSubmission) {
    label = "Saved answer needs recovery";
    detail = snapshot.pendingSubmission.error.message;
  } else if (snapshot.pendingInputs.length > 0) {
    label = "Waiting for your input";
    detail = "Answer the question or approval below to continue this response.";
  } else if (snapshot.phase === "cancelling") {
    label = "Cancelling…";
    detail = "Cancellation does not refund charges already incurred.";
  } else if (snapshot.status === "queued") {
    label = "Waiting in queue";
    detail = "The agent accepted the request and is waiting to run it.";
  } else if (snapshot.status === "in_progress" && activeOperation) {
    const isImageOperation = /image|photo|picture/i.test(
      `${activeOperation.kind} ${activeOperation.name}`,
    );
    label = isImageOperation ? "Generating image" : activeOperation.name;
    detail = `${activeOperation.name} · ${activeOperation.status.replaceAll("_", " ")}`;
  } else if (snapshot.status === "completed") {
    label = operationFailure ? "Completed with operation issues" : "Completed";
    detail = operationFailure?.error?.message ?? "The agent finished this response.";
  } else if (snapshot.status === "incomplete") {
    label = "Incomplete";
    detail = "The agent stopped before full completion.";
  } else if (snapshot.status === "failed") {
    label = "Generation failed";
    detail = snapshot.error?.message ?? operationFailure?.error?.message ?? "The response failed.";
  } else if (snapshot.status === "cancelled") {
    label = "Cancelled";
    detail = "The response was cancelled.";
  }

  const isActive = !isSnapshotStopped(snapshot) && snapshot.phase !== "cancelling";

  return (
    <section
      className="rounded-2xl border border-zinc-800 bg-zinc-950/40 p-4"
      aria-live="polite"
      aria-label="Generation status"
    >
      <div className="flex items-start gap-3">
        {isActive || reconnecting || cancelling ? (
          <LoaderCircle
            className="mt-0.5 size-4 shrink-0 animate-spin text-violet-400"
            aria-hidden="true"
          />
        ) : snapshot.status === "failed" || operationFailure ? (
          <CircleAlert className="mt-0.5 size-4 shrink-0 text-red-400" aria-hidden="true" />
        ) : (
          <span className="mt-1.5 size-2 shrink-0 rounded-full bg-emerald-400" aria-hidden="true" />
        )}
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-zinc-200">{label}</p>
          <p className="mt-1 text-xs leading-5 text-ink-subtle">{detail}</p>
        </div>
        {onCancel && isActive ? (
          <Button
            variant="ghost"
            className="min-h-8 px-2 py-1 text-xs"
            onClick={onCancel}
            isLoading={cancelling}
          >
            <Square className="size-3" aria-hidden="true" />
            Cancel
          </Button>
        ) : null}
      </div>

      {snapshot.operations.length > 0 ? (
        <ul className="mt-4 space-y-2 border-t border-zinc-800/80 pt-3">
          {snapshot.operations.map((operation) => (
            <li key={operation.id} className="text-xs leading-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-zinc-400">{operation.name}</span>
                <span className="rounded-full border border-zinc-800 px-2 py-0.5 text-[10px] text-ink-subtle">
                  {operation.status.replaceAll("_", " ")}
                </span>
              </div>
              {operation.progress ? (
                <p className="mt-1 text-ink-subtle">
                  {operation.progress.message ?? "Progress"}
                  {operation.progress.total !== null
                    ? ` · ${operation.progress.completed}/${operation.progress.total}`
                    : ` · ${operation.progress.completed} completed`}
                </p>
              ) : null}
              {operation.error ? (
                <p className="mt-1 text-red-300">{operation.error.message}</p>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
