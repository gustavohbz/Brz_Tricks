import { MAX_TEXT_LENGTH, sanitizeTextInput } from "./text-input";
/* =========================================================
    setup — as medidas do skate que o usuário anota
    ---------------------------------------------------------
    • Módulo seguro para o navegador e funções do servidor.
    • O mesmo allowlist é aplicado ao digitar, ler armazenamento
      local e validar dados recebidos no servidor.
    ========================================================= */

/** As quatro peças que a pessoa anota */
export type Setup = { truck: string; shape: string; wheel: string; bearing: string };

/** Chave do localStorage onde o setup fica quando a pessoa não tem conta */
export const SETUP_KEY = "skate-do-zero:setup";

/** Formulário vazio */
export const emptySetup: Setup = { truck: "", shape: "", wheel: "", bearing: "" };

/** Limite de caracteres por campo (o mesmo do formulário) */
export const SETUP_FIELD_MAX = MAX_TEXT_LENGTH;

/**
 * Aceita caracteres úteis para medidas e especificações do skate:
 * letras, números, espaços e hífen.
 * Remove controles, marcação HTML e qualquer outro caractere.
 */
export function sanitizeSetupValue(value: unknown): string {
  return sanitizeTextInput(value).trim();
}

/**
 * Converte qualquer valor recebido em um Setup válido.
 * Guarda só as quatro peças conhecidas e aplica o mesmo allowlist
 * tanto aos valores locais quanto aos enviados para o servidor.
 */
export function sanitizeSetup(input: unknown): Setup {
  const src = (input ?? {}) as Record<string, unknown>;
  const campo = (chave: keyof Setup) => sanitizeSetupValue(src[chave]);
  return {
    truck: campo("truck"),
    shape: campo("shape"),
    wheel: campo("wheel"),
    bearing: campo("bearing"),
  };
}

/** Preserve stored measurements while new input uses the stricter allowlist. */
export function readSavedSetup(input: unknown): Setup {
  const source = input && typeof input === "object" ? input as Record<string, unknown> : {};
  const field = (key: keyof Setup): string => { const value = source[key]; return typeof value === "string" ? value : ""; };
  return { truck: field("truck"), shape: field("shape"), wheel: field("wheel"), bearing: field("bearing") };
}
