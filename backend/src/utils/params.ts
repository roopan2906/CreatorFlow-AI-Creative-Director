import { HttpError } from "../middleware/http-error.js";

export function requiredParam(value: string | string[] | undefined, name: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new HttpError(400, "INVALID_PATH_PARAM", `${name} is required.`);
  }
  return value;
}
