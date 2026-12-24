import type { AnswerView, PendingInputView } from "@creatorflow/shared";
import { HttpError } from "../middleware/http-error.js";

function invalidAnswer(message: string): never {
  throw new HttpError(400, "INVALID_ANSWER", message);
}

export function validateAnswer(input: PendingInputView, answer: AnswerView): void {
  if (input.kind === "approval") {
    if (answer.kind !== "approval") {
      invalidAnswer("This request requires an approval decision.");
    }
    if (!input.acceptedAnswers.includes(answer.decision)) {
      invalidAnswer("That approval decision is not accepted for this request.");
    }
    return;
  }

  if (answer.kind !== "answers") {
    invalidAnswer("This request requires clarification answers.");
  }

  const expectedQuestionIds = new Set(input.questions.map((question) => question.id));
  const seenQuestionIds = new Set<string>();

  if (answer.answers.length !== input.questions.length) {
    invalidAnswer("Answer every question exactly once.");
  }

  for (const answerItem of answer.answers) {
    if (
      !expectedQuestionIds.has(answerItem.questionId) ||
      seenQuestionIds.has(answerItem.questionId)
    ) {
      invalidAnswer("Each returned question must be answered exactly once.");
    }
    seenQuestionIds.add(answerItem.questionId);

    const question = input.questions.find((item) => item.id === answerItem.questionId);
    if (!question) {
      invalidAnswer("A question is no longer available. Refresh and try again.");
    }

    const uniqueOptionIds = new Set(answerItem.selectedOptionIds);
    if (uniqueOptionIds.size !== answerItem.selectedOptionIds.length) {
      invalidAnswer("Do not select the same option more than once.");
    }
    if (!question.multiple && answerItem.selectedOptionIds.length > 1) {
      invalidAnswer(`Select at most one option for “${question.text}”.`);
    }

    const validOptionIds = new Set(question.options.map((option) => option.id));
    if (answerItem.selectedOptionIds.some((id) => !validOptionIds.has(id))) {
      invalidAnswer(`Choose only the returned options for “${question.text}”.`);
    }

    if (answerItem.text !== undefined && !question.allowText) {
      invalidAnswer(`Free text is not allowed for “${question.text}”.`);
    }

    if (answerItem.selectedOptionIds.length === 0 && !answerItem.text?.trim()) {
      invalidAnswer(`Provide an option or allowed text for “${question.text}”.`);
    }
  }

  if (seenQuestionIds.size !== expectedQuestionIds.size) {
    invalidAnswer("Answer every question exactly once.");
  }
}
