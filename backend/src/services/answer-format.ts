import type { AnswerView, PendingInputView } from "@creatorflow/shared";

export function formatAnswerForDisplay(input: PendingInputView, answer: AnswerView): string {
  if (answer.kind === "approval") {
    return answer.decision === "approve"
      ? "Approved the requested action."
      : "Rejected the requested action.";
  }

  if (input.kind !== "clarification") {
    return "Submitted clarification answers.";
  }

  return answer.answers
    .map((answerItem) => {
      const question = input.questions.find((item) => item.id === answerItem.questionId);
      const selectedLabels = question?.options
        .filter((option) => answerItem.selectedOptionIds.includes(option.id))
        .map((option) => option.label);
      const values = [...(selectedLabels ?? [])];
      if (answerItem.text?.trim()) {
        values.push(answerItem.text.trim());
      }
      return `${question?.text ?? "Question"}: ${values.join(", ") || "No answer"}`;
    })
    .join("\n");
}
