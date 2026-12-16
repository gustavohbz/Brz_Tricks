import { z } from "zod";
import { textInputSchema } from "./text-input";
import { sections } from "@/data/tricks";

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

export const GROUP_ENTRY_PREFIX = "brz-group-v1:";
export const MAX_TRAINING_GROUPS = 20;
export const MAX_GROUP_TRICKS = 30;
const availableTricks = new Set(sections.flatMap(section => section.tricks.map(trick => trick.name)));
export const trainingGroupSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(1).max(40)
    .regex(/^[\p{L}\p{N}][\p{L}\p{N} _-]*$/u, "Use letras, números, espaços, hífen ou sublinhado no nome do grupo."),
  tricks: z.array(z.string().min(1).max(100)).min(1).max(MAX_GROUP_TRICKS),
}).strict().superRefine((group, ctx) => {
  if (new Set(group.tricks).size !== group.tricks.length) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "O grupo não pode conter manobras duplicadas.", path: ["tricks"] });
  }
  group.tricks.forEach((trick, index) => {
    if (!availableTricks.has(trick)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Manobra não encontrada no catálogo.", path: ["tricks", index] });
    }
  });
});
export const trainingGroupsSchema = z.array(trainingGroupSchema).max(MAX_TRAINING_GROUPS)
  .superRefine((groups, ctx) => {
    const ids = new Set<string>();
    const names = new Set<string>();
    groups.forEach((group, index) => {
      const normalizedName = group.name.normalize("NFC").trim().toLocaleLowerCase("pt-BR");
      if (ids.has(group.id)) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Identificador de grupo duplicado.", path: [index, "id"] });
      if (names.has(normalizedName)) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Já existe um grupo com esse nome.", path: [index, "name"] });
      ids.add(group.id);
      names.add(normalizedName);
    });
  });

export const planInputSchema = z.object({
  seg: z.array(z.string()), ter: z.array(z.string()),
  qua: z.array(z.string()), qui: z.array(z.string()),
  sex: z.array(z.string()), sab: z.array(z.string()),
  dom: z.array(z.string()), stretchingDefaultApplied: z.boolean(),
  groups: trainingGroupsSchema.default([]),
}).strict();

/** Grandfather only the caller's previously stored values, never client-provided history. */
export function validatePlanChanges(value: unknown, previous: unknown): Plan {
  const plan = planInputSchema.parse(value);
  const old = normalizePlan(previous);
  const existing = new Set(PLAN_DAY_IDS.flatMap(day => old[day]));
  const oldGroupEntries = new Set(PLAN_DAY_IDS.flatMap(day => old[day]).filter(entry => entry.startsWith(GROUP_ENTRY_PREFIX)));
  const groupIds = new Set(plan.groups.map(group => group.id));
  for (const day of PLAN_DAY_IDS) {
    if (plan[day].length > Math.max(30, old[day].length)) throw new Error("Máximo de 30 atividades por dia.");
    for (const entry of plan[day]) {
      if (entry.startsWith(GROUP_ENTRY_PREFIX)) {
        let groupId: string;
        try {
          const parsed = JSON.parse(entry.slice(GROUP_ENTRY_PREFIX.length)) as { groupId?: unknown };
          if (typeof parsed.groupId !== "string") throw new Error();
          groupId = parsed.groupId;
        } catch {
          if (oldGroupEntries.has(entry)) continue;
          throw new Error("Referência de grupo inválida.");
        }
        if (!groupIds.has(groupId) && !oldGroupEntries.has(entry)) throw new Error("Grupo não encontrado.");
      } else if (!existing.has(entry)) {
        activityEntrySchema.parse(entry);
      }
    }
  }
  return { ...plan, groups: plan.groups };
}

export type PlanDay = (typeof PLAN_DAY_IDS)[number];
export type Plan = Record<PlanDay, string[]> & {
  /**
   * Marca que o alongamento padrão já foi oferecido nesta agenda.
   * Mantém a remoção voluntária ao recarregar o planner.
   */
  stretchingDefaultApplied: boolean;
  groups: TrainingGroup[];
};

export type TrainingGroup = {
  id: string;
  name: string;
  tricks: string[];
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
    groups: [],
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

  const groups = Array.isArray(source.groups)
    ? source.groups.filter((group): group is TrainingGroup => {
        if (!group || typeof group !== "object") return false;
        const item = group as Record<string, unknown>;
        return typeof item.id === "string" && typeof item.name === "string" &&
          Array.isArray(item.tricks) && item.tricks.every(trick => typeof trick === "string");
      }).slice(0, MAX_TRAINING_GROUPS)
    : [];
  return { ...plan, stretchingDefaultApplied: true, groups };
}

/** Verifica somente atividades dos dias, ignorando os metadados do planner. */
export function hasPlanActivities(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const plan = value as Record<string, unknown>;
  return PLAN_DAY_IDS.some((day) => Array.isArray(plan[day]) && plan[day].length > 0);
}
