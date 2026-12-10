import { z } from "zod";
import { textInputSchema } from "./text-input";

export const PLAN_DAY_IDS = ["seg", "ter", "qua", "qui", "sex", "sab", "dom"] as const;
export const ENTRY_PREFIX = "brz-planner-v1:";
export const scheduledEntrySchema = z.object({
  type: z.enum(["SLIDES", "GRINDS", "TRICKS", "FORTALECIMENTO"]),
  category: z.enum(["bordas", "corrimaos", "manobras", "flat", "subindo", "descendo", "condicionamento", "alongamento"]),
  name: textInputSchema(1),
}).strict().refine(entry => {
  const categories = { SLIDES: ["bordas", "corrimaos"], GRINDS: ["manobras"], TRICKS: ["flat", "subindo", "descendo"], FORTALECIMENTO: ["condicionamento", "alongamento"] };
  return categories[entry.type].includes(entry.category);
}, "Categoria inválida.");

export const activityEntrySchema = z.string().max(500).transform((value, ctx) => {
  try {
    if (!value.startsWith(ENTRY_PREFIX)) return textInputSchema(1).parse(value);
    const entry = scheduledEntrySchema.parse(JSON.parse(value.slice(ENTRY_PREFIX.length)));
    return ENTRY_PREFIX + JSON.stringify(entry);
  } catch {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Atividade inválida. Use até 100 letras, números, espaços e hífen." });
    return z.NEVER;
  }
});

export const planInputSchema = z.object({
  seg: z.array(z.string()), ter: z.array(z.string()),
  qua: z.array(z.string()), qui: z.array(z.string()),
  sex: z.array(z.string()), sab: z.array(z.string()),
  dom: z.array(z.string()), stretchingDefaultApplied: z.boolean(),
}).strict();

/** Grandfather only the caller's previously stored values, never client-provided history. */
export function validatePlanChanges(value: unknown, previous: unknown): Plan {
  const plan = planInputSchema.parse(value);
  const old = normalizePlan(previous);
  const existing = new Set(PLAN_DAY_IDS.flatMap(day => old[day]));
  for (const day of PLAN_DAY_IDS) {
    if (plan[day].length > Math.max(30, old[day].length)) throw new Error("Máximo de 30 atividades por dia.");
    for (const entry of plan[day]) if (!existing.has(entry)) activityEntrySchema.parse(entry);
  }
  return plan;
}

export type PlanDay = (typeof PLAN_DAY_IDS)[number];
export type Plan = Record<PlanDay, string[]> & {
  /**
   * Marca que o alongamento padrão já foi oferecido nesta agenda.
   * Mantém a remoção voluntária ao recarregar o planner.
   */
  stretchingDefaultApplied: boolean;
};

export const WEEKLY_STRETCHING = "Alongamento";

export const STRENGTHENING_ACTIVITIES = [
  { name: "Corrida", level: "Condicionamento", family: "Fortalecimento" },
  { name: "Fortalecimento lateral", level: "Condicionamento", family: "Fortalecimento" },
  { name: "Prancha", level: "Condicionamento", family: "Fortalecimento" },
] as const;

export const PREPARATION_ACTIVITIES = [
  { name: WEEKLY_STRETCHING, level: "Mobilidade", family: "Preparação" },
] as const;

/** Cria uma semana nova com alongamento como primeira atividade da segunda-feira. */
export function emptyPlan(): Plan {
  return {
    seg: [WEEKLY_STRETCHING],
    ter: [],
    qua: [],
    qui: [],
    sex: [],
    sab: [],
    dom: [],
    stretchingDefaultApplied: true,
  };
}

/**
 * Normaliza planos antigos e aplica o alongamento padrão uma única vez.
 * Depois de salvo o marcador, a ausência do alongamento significa que a
 * pessoa escolheu removê-lo e essa escolha é preservada.
 */
export function normalizePlan(value: unknown): Plan {
  const source =
    value && typeof value === "object" && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {};
  const plan = Object.fromEntries(
    PLAN_DAY_IDS.map((day) => {
      const activities = source[day];
      return [
        day,
        Array.isArray(activities)
          ? activities.filter((item): item is string => typeof item === "string")
          : [],
      ];
    }),
  ) as Record<PlanDay, string[]>;

  const alreadyHasStretching = PLAN_DAY_IDS.some((day) =>
    plan[day].includes(WEEKLY_STRETCHING),
  );
  if (source["stretchingDefaultApplied"] !== true && !alreadyHasStretching) {
    plan.seg = [WEEKLY_STRETCHING, ...plan.seg];
  }

  return { ...plan, stretchingDefaultApplied: true };
}

/** Verifica somente atividades dos dias, ignorando os metadados do planner. */
export function hasPlanActivities(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const plan = value as Record<string, unknown>;
  return PLAN_DAY_IDS.some((day) => Array.isArray(plan[day]) && plan[day].length > 0);
}
