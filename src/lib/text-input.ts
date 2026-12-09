import { z } from "zod";

export const MAX_TEXT_LENGTH = 100;
export const TEXT_INPUT_HELP = "Até 100 caracteres: letras, números, espaços e hífen (-).";

export function sanitizeTextInput(value: unknown): string {
  if (typeof value !== "string") return "";
  return Array.from(value.normalize("NFC").replace(/[^\p{L}\p{N} -]/gu, ""))
    .slice(0, MAX_TEXT_LENGTH).join("");
}

/** Reject invalid submissions rather than silently changing them on the server. */
export function textInputSchema(min = 0) {
  return z.string().refine(value => value === sanitizeTextInput(value), TEXT_INPUT_HELP)
    .transform(value => value.trim())
    .pipe(z.string().min(min, "Preencha este campo.").max(MAX_TEXT_LENGTH, TEXT_INPUT_HELP));
}