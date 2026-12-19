import { useState } from "react";
import type { AnswerSubmissionView, AnswerView, PendingInputView } from "@creatorflow/shared";
import { CircleHelp, ShieldCheck } from "lucide-react";
import { Alert, Button } from "../common";

interface PendingInputFormProps {
  responseId: string;
  input: PendingInputView;
  isAnswering: boolean;
  onAnswer: (responseId: string, input: AnswerSubmissionView) => Promise<boolean>;
}

interface QuestionState {
  selectedOptionIds: string[];
  text: string;
}

export function PendingInputForm({
  responseId,
  input,
  isAnswering,
  onAnswer,
}: PendingInputFormProps) {
  const [questions, setQuestions] = useState<Record<string, QuestionState>>({});
  const [attempt, setAttempt] = useState<AnswerSubmissionView | null>(null);
  const [failed, setFailed] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const submit = async (prepared?: AnswerSubmissionView) => {
    setValidationError(null);
    let submission = prepared ?? attempt;

    if (!submission && input.kind === "clarification") {
      const answers = input.questions.map((question) => {
        const state = questions[question.id] ?? { selectedOptionIds: [], text: "" };
        if (state.selectedOptionIds.length === 0 && !state.text.trim()) {
          setValidationError(`Answer “${question.text}” before continuing.`);
          return null;
        }
        return {
          questionId: question.id,
          selectedOptionIds: state.selectedOptionIds,
          ...(question.allowText && state.text.trim() ? { text: state.text.trim() } : {}),
        };
      });
      if (answers.some((answer) => answer === null)) {
        return;
      }
      submission = {
        commandId: crypto.randomUUID(),
        inputRequestId: input.id,
        answer: {
          kind: "answers",
          answers: answers.filter((answer) => answer !== null),
        },
      };
    }

    if (!submission) {
      return;
    }

    setAttempt(submission);
    setFailed(false);
    const succeeded = await onAnswer(responseId, submission);
    if (succeeded) {
      setAttempt(null);
      setFailed(false);
    } else {
      setFailed(true);
    }
  };

  const submitApproval = (decision: "approve" | "reject") => {
    if (failed && attempt?.answer.kind === "approval" && attempt.answer.decision !== decision) {
      return;
    }
    void submit({
      commandId: attempt?.commandId ?? crypto.randomUUID(),
      inputRequestId: input.id,
      answer: { kind: "approval", decision },
    });
  };

  const updateQuestion = (questionId: string, update: Partial<QuestionState>) => {
    if (failed) return;
    setAttempt(null);
    setQuestions((current) => {
      const existing = current[questionId];
      return {
        ...current,
        [questionId]: {
          selectedOptionIds: existing?.selectedOptionIds ?? [],
          text: existing?.text ?? "",
          ...update,
        },
      };
    });
    setValidationError(null);
  };

  return (
    <section className="rounded-2xl border border-violet-800/60 bg-violet-950/10 p-5">
      <div className="flex items-start gap-3">
        {input.kind === "approval" ? (
          <ShieldCheck className="mt-0.5 size-5 shrink-0 text-violet-300" aria-hidden="true" />
        ) : (
          <CircleHelp className="mt-0.5 size-5 shrink-0 text-violet-300" aria-hidden="true" />
        )}
        <div>
          <h3 className="text-sm font-semibold text-zinc-100">
            {input.kind === "approval" ? "Approval required" : "The agent needs your input"}
          </h3>
          <p className="mt-1 text-sm leading-6 text-zinc-400">{input.prompt}</p>
          {input.expiresAt ? (
            <p className="mt-2 text-xs text-ink-subtle">
              Expires {new Date(input.expiresAt).toLocaleString()}
            </p>
          ) : null}
        </div>
      </div>

      {input.kind === "clarification" ? (
        <div className="mt-5 space-y-5">
          {input.questions.map((question) => {
            const state = questions[question.id] ?? { selectedOptionIds: [], text: "" };
            return (
              <fieldset key={question.id} disabled={isAnswering || failed}>
                <legend className="text-sm font-medium text-zinc-200">{question.text}</legend>
                <div className="mt-3 space-y-2">
                  {question.options.map((option) => {
                    const checked = state.selectedOptionIds.includes(option.id);
                    return (
                      <label
                        key={option.id}
                        className="flex cursor-pointer items-start gap-3 rounded-xl border border-zinc-800 bg-zinc-950/40 p-3 text-sm text-zinc-300 hover:border-zinc-700"
                      >
                        <input
                          type={question.multiple ? "checkbox" : "radio"}
                          name={`${input.id}-${question.id}`}
                          value={option.id}
                          checked={checked}
                          onChange={() => {
                            const selectedOptionIds = question.multiple
                              ? checked
                                ? state.selectedOptionIds.filter((id) => id !== option.id)
                                : [...state.selectedOptionIds, option.id]
                              : [option.id];
                            updateQuestion(question.id, { selectedOptionIds });
                          }}
                          className="mt-1 size-4 accent-violet-500"
                        />
                        <span>
                          <span className="block">{option.label}</span>
                          {option.description ? (
                            <span className="mt-1 block text-xs text-ink-subtle">
                              {option.description}
                            </span>
                          ) : null}
                        </span>
                      </label>
                    );
                  })}
                </div>
                {question.allowText ? (
                  <label className="mt-3 block text-xs text-ink-subtle">
                    Additional detail (optional when an option is selected)
                    <textarea
                      value={state.text}
                      onChange={(event) =>
                        updateQuestion(question.id, { text: event.target.value })
                      }
                      maxLength={2_000}
                      rows={2}
                      className="mt-2 w-full resize-y rounded-xl border border-zinc-800 bg-zinc-950/60 p-3 text-sm text-zinc-200 outline-none focus:border-violet-600"
                    />
                  </label>
                ) : null}
              </fieldset>
            );
          })}
        </div>
      ) : null}

      {validationError ? (
        <div className="mt-4">
          <Alert variant="error">{validationError}</Alert>
        </div>
      ) : null}
      {failed ? (
        <div className="mt-4">
          <Alert variant="error">
            The answer was not confirmed. Retry with the same command ID, or reload before changing
            it.
          </Alert>
        </div>
      ) : null}

      <div className="mt-5 flex flex-wrap justify-end gap-3">
        {input.kind === "approval" ? (
          input.acceptedAnswers.map((decision) => {
            const answer = attempt?.answer as Extract<AnswerView, { kind: "approval" }> | undefined;
            const isRetry = failed && answer?.decision === decision;
            const isSelectedAttempt = answer?.decision === decision;
            if (failed && answer && answer.decision !== decision) {
              return null;
            }
            return (
              <Button
                key={decision}
                variant={decision === "reject" ? "danger" : "primary"}
                isLoading={isAnswering && isSelectedAttempt}
                disabled={isAnswering || (failed && !isRetry)}
                onClick={() => submitApproval(decision)}
              >
                {isRetry
                  ? `Retry ${decision === "approve" ? "approval" : "rejection"}`
                  : decision === "approve"
                    ? "Approve"
                    : "Reject"}
              </Button>
            );
          })
        ) : (
          <Button
            isLoading={isAnswering}
            disabled={failed && !attempt}
            onClick={() => void submit()}
          >
            {failed ? "Retry answer" : "Submit answer"}
          </Button>
        )}
      </div>
    </section>
  );
}
