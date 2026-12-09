import { MAX_TEXT_LENGTH, sanitizeTextInput } from "./text-input";
/** Regras para nomes locais: letras, números, espaços e hífen. */
export const MAX_PROFILE_NAME_LENGTH = MAX_TEXT_LENGTH;

export function sanitizeProfileName(value: unknown): string {
  return sanitizeTextInput(value);
}

export function normalizeProfileName(value: unknown): string {
  return sanitizeProfileName(value).trim();
}
