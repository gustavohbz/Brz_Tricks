export const PLAN_DAY_IDS = ["seg", "ter", "qua", "qui", "sex", "sab", "dom"] as const;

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
