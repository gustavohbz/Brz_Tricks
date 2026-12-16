/* =========================================================
   CRONOGRAMA DE TREINOS
   ---------------------------------------------------------
   O usuário organiza a semana por tipo de treino, categoria e atividade.
   O formato salvo continua compatível com o plano local e na nuvem.
   ========================================================= */
import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Eye, FolderPlus, Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import type { previewTrainingPdf } from "@/lib/training-pdf";
import { sections } from "@/data/tricks";
import {
  emptyPlan,
  normalizePlan,
  PLAN_DAY_IDS,
  PREPARATION_ACTIVITIES,
  STRENGTHENING_ACTIVITIES,
  GROUP_ENTRY_PREFIX,
  MAX_TRAINING_GROUPS,
  MAX_GROUP_TRICKS,
  type Plan,
  type PlanDay,
  type TrainingGroup,
} from "@/lib/training-plan";
import { Button } from "@/components/ui/button";
import { MAX_TEXT_LENGTH, sanitizeTextInput, TEXT_INPUT_HELP } from "@/lib/text-input";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const DAYS = [
  { id: "seg", label: "Segunda" },
  { id: "ter", label: "Terça" },
  { id: "qua", label: "Quarta" },
  { id: "qui", label: "Quinta" },
  { id: "sex", label: "Sexta" },
  { id: "sab", label: "Sábado" },
  { id: "dom", label: "Domingo" },
] as const;

export const STORAGE_KEY = "cronograma-treinos";

const TRAINING_TYPES = [
  { id: "SLIDES", label: "Slides" },
  { id: "GRINDS", label: "Grinds" },
  { id: "TRICKS", label: "Tricks" },
  { id: "FORTALECIMENTO", label: "Fortalecimento" },
] as const;

type TrainingType = (typeof TRAINING_TYPES)[number]["id"];

const CATEGORIES: Record<TrainingType, { id: string; label: string }[]> = {
  SLIDES: [
    { id: "bordas", label: "Bordas" },
    { id: "corrimaos", label: "Corrimãos" },
  ],
  GRINDS: [{ id: "manobras", label: "Manobras de grind" }],
  TRICKS: [
    { id: "flat", label: "Flat" },
    { id: "subindo", label: "Subindo obstáculo" },
    { id: "descendo", label: "Descendo obstáculo" },
  ],
  FORTALECIMENTO: [
    { id: "condicionamento", label: "Condicionamento" },
    { id: "alongamento", label: "Alongamento" },
  ],
};

const CATEGORY_LABELS: Record<string, string> = Object.fromEntries(
  Object.values(CATEGORIES)
    .flat()
    .map((category) => [category.id, category.label]),
);

const ENTRY_PREFIX = "brz-planner-v1:";

type ScheduledEntry = {
  type: TrainingType;
  category: string;
  name: string;
};

function encodeEntry(entry: ScheduledEntry) {
  return ENTRY_PREFIX + JSON.stringify(entry);
}

/** Mantém a leitura de itens antigos que foram salvos somente como texto. */
function decodeEntry(value: string): ScheduledEntry | null {
  if (!value.startsWith(ENTRY_PREFIX)) return null;
  try {
    const entry = JSON.parse(value.slice(ENTRY_PREFIX.length)) as ScheduledEntry;
    if (
      !TRAINING_TYPES.some((type) => type.id === entry.type) ||
      typeof entry.category !== "string" ||
      typeof entry.name !== "string"
    ) {
      return null;
    }
    return entry;
  } catch {
    return null;
  }
}

function encodeGroupEntry(groupId: string) {
  return GROUP_ENTRY_PREFIX + JSON.stringify({ groupId });
}

function decodeGroupEntry(value: string): string | null {
  if (!value.startsWith(GROUP_ENTRY_PREFIX)) return null;
  try {
    const parsed = JSON.parse(value.slice(GROUP_ENTRY_PREFIX.length)) as { groupId?: unknown };
    return typeof parsed.groupId === "string" ? parsed.groupId : null;
  } catch {
    return null;
  }
}

function displayEntry(value: string, groups: TrainingGroup[] = []) {
  const groupId = decodeGroupEntry(value);
  if (groupId) {
    const group = groups.find(item => item.id === groupId);
    return { name: group?.name ?? "Grupo indisponível", context: group ? `Grupo · ${group.tricks.length} manobras` : "Grupo não encontrado" };
  }
  const entry = decodeEntry(value);
  if (!entry) {
    const legacyStrength = STRENGTHENING_ACTIVITIES.find((item) => item.name === value);
    const legacyPreparation = PREPARATION_ACTIVITIES.find((item) => item.name === value);
    const legacyContext = legacyStrength
      ? `Fortalecimento · ${legacyStrength.family}`
      : legacyPreparation
        ? "Fortalecimento · Alongamento"
        : "";
    return { name: value, context: legacyContext };
  }
  const typeLabel = TRAINING_TYPES.find((type) => type.id === entry.type)?.label ?? entry.type;
  return {
    name: entry.name,
    context: `${typeLabel} · ${CATEGORY_LABELS[entry.category] ?? entry.category}`,
  };
}

function cleanActivityName(value: string, trim = false) {
  const sanitized = sanitizeTextInput(value);
  return trim ? sanitized.trim() : sanitized;
}

function sanitizeGroupName(value: string) {
  return value.normalize("NFC").replace(/[<>\p{Cc}]/gu, "").slice(0, 40);
}
export function Cronograma({
  value,
  onChange,
  title = "Cronograma de treinos",
  eyebrow = "Seu treino",
  description = "Escolha o dia, o tipo de treino e a categoria para organizar sua semana. O cronograma fica salvo neste navegador.",
}: {
  value?: Plan;
  onChange?: (plan: Plan) => void;
  title?: string;
  eyebrow?: string;
  description?: string;
} = {}) {
  const controlled = value !== undefined;
  const [localPlan, setLocalPlan] = useState<Plan>(emptyPlan);
  const [storageReady, setStorageReady] = useState(false);
  const plan = controlled ? normalizePlan(value) : localPlan;
  const setPlan = (updater: (p: Plan) => Plan) => {
    if (controlled) onChange?.(updater(plan));
    else setLocalPlan(updater);
  };

  const [day, setDay] = useState<PlanDay>(DAYS[0].id);
  const [trainingType, setTrainingType] = useState<TrainingType>("TRICKS");
  const [category, setCategory] = useState("flat");
  const [query, setQuery] = useState("");
  const [activityName, setActivityName] = useState("");
  const [groupName, setGroupName] = useState("");
  const [groupTrickSelection, setGroupTrickSelection] = useState<string[]>([]);
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);
  const [groupEditorOpen, setGroupEditorOpen] = useState(false);
  const selectedDay = DAYS.find((currentDay) => currentDay.id === day) ?? DAYS[0];
  const selectedDayIndex = DAYS.findIndex((currentDay) => currentDay.id === day);
  const selectedDayActivities = plan[day] ?? [];

  const changeDay = (direction: -1 | 1) => {
    const nextIndex = (selectedDayIndex + direction + DAYS.length) % DAYS.length;
    setDay(DAYS[nextIndex].id);
  };

  const categories = CATEGORIES[trainingType];
  const fallbackCategory = categories[0] ?? { id: "flat", label: "Flat" };
  const selectedCategory =
    categories.find((item) => item.id === category) ?? fallbackCategory;
  const isFlatTricks = trainingType === "TRICKS" && selectedCategory.id === "flat";
  const hasCatalog = isFlatTricks || trainingType === "FORTALECIMENTO";

  useEffect(() => {
    if (controlled) return;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setLocalPlan(normalizePlan(JSON.parse(raw)));
    } catch {
      /* ignora dados corrompidos */
    }
    setStorageReady(true);
  }, [controlled]);

  useEffect(() => {
    if (controlled || !storageReady) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(localPlan));
    } catch {
      /* storage indisponível */
    }
  }, [controlled, localPlan, storageReady]);

  const tricks = useMemo(() => {
    const available =
      trainingType === "FORTALECIMENTO"
        ? selectedCategory.id === "condicionamento"
          ? STRENGTHENING_ACTIVITIES
          : PREPARATION_ACTIVITIES
        : sections.flatMap((section) =>
            section.tricks.map((trick) => ({
              name: trick.name,
              level: trick.level,
              family: section.title,
            })),
          );
    const q = query.trim().toLocaleLowerCase("pt-BR");
    return available.filter((item) => !q || item.name.toLocaleLowerCase("pt-BR").includes(q));
  }, [query, trainingType, selectedCategory.id]);

  const saveGroup = () => {
    const cleanName = sanitizeGroupName(groupName).trim();
    if (!cleanName || cleanName.length > 40 || /[<>\p{Cc}]/u.test(cleanName)) { toast.error("Informe um nome válido de até 40 caracteres, sem marcação HTML."); return; }
    if (groupTrickSelection.length === 0 || groupTrickSelection.length > MAX_GROUP_TRICKS) { toast.error("Selecione de 1 a " + MAX_GROUP_TRICKS + " manobras."); return; }
    const duplicate = plan.groups.some(group => group.id !== editingGroupId && group.name.toLocaleLowerCase("pt-BR") === cleanName.toLocaleLowerCase("pt-BR"));
    if (duplicate) { toast.error("Já existe um grupo com esse nome."); return; }
    if (!editingGroupId && plan.groups.length >= MAX_TRAINING_GROUPS) { toast.error("Você pode criar até " + MAX_TRAINING_GROUPS + " grupos."); return; }
    const nextGroup: TrainingGroup = { id: editingGroupId ?? crypto.randomUUID(), name: cleanName, tricks: groupTrickSelection };
    setPlan(current => ({ ...current, groups: editingGroupId ? current.groups.map(group => group.id === editingGroupId ? nextGroup : group) : [...current.groups, nextGroup] }));
    setGroupName(""); setGroupTrickSelection([]); setEditingGroupId(null); setGroupEditorOpen(false);
    toast.success(editingGroupId ? "Grupo atualizado!" : "Grupo criado!");
  };

  const editGroup = (group: TrainingGroup) => { setEditingGroupId(group.id); setGroupName(group.name); setGroupTrickSelection(group.tricks); setGroupEditorOpen(true); };

  const deleteGroup = (groupId: string) => {
    const groupToDelete = plan.groups.find(group => group.id === groupId);
    if (!groupToDelete || !window.confirm("Excluir o grupo " + groupToDelete.name + "? Ele também será removido de todos os dias do cronograma.")) return;
    const reference = encodeGroupEntry(groupId);
    setPlan(current => ({ ...current, groups: current.groups.filter(group => group.id !== groupId), ...Object.fromEntries(PLAN_DAY_IDS.map(currentDay => [currentDay, current[currentDay].filter(entry => entry !== reference)])) }));
    if (editingGroupId === groupId) { setEditingGroupId(null); setGroupName(""); setGroupTrickSelection([]); }
    if (activeGroupId === groupId) setActiveGroupId(null);
    toast.success("Grupo excluído.");
  };

  const addGroupToDay = (group: TrainingGroup) => {
    const reference = encodeGroupEntry(group.id);
    if (plan[day].includes(reference)) { toast.info("Esse grupo já está no treino deste dia."); return; }
    if (plan[day].length >= 30) { toast.error("Limite de 30 atividades neste dia."); return; }
    setPlan(current => ({ ...current, [day]: [...current[day], reference] }));
    toast.success("Grupo adicionado!", { duration: 1800 });
  };

  const add = (name: string) => {
    if (plan[day].length >= 30) return;
    const cleanName = cleanActivityName(name, true);
    if (!cleanName) return;
    const entry = encodeEntry({
      type: trainingType,
      category: selectedCategory.id,
      name: cleanName,
    });
    if (plan[day]?.includes(entry)) return;

    setPlan((current) => ({
      ...current,
      [day]: [...(current[day] ?? []), entry],
    }));
    setActivityName("");
    toast.success("Adicionado!", { duration: 1800 });
  };

  const remove = (targetDay: PlanDay, entry: string) =>
    setPlan((current) => ({
      ...current,
      [targetDay]: (current[targetDay] ?? []).filter((item) => item !== entry),
    }));

  const total = PLAN_DAY_IDS.reduce((count, currentDay) => count + plan[currentDay].length, 0);

  const [pdfExport, setPdfExport] = useState<{ source: string; blob: Blob; preview: typeof previewTrainingPdf } | null>(null);
  const [pdfError, setPdfError] = useState(false);
  const [pdfRetry, setPdfRetry] = useState(0);
  const pdfSource = JSON.stringify(plan);
  useEffect(() => {
    let cancelled = false;
    setPdfError(false);
    const snapshot = JSON.parse(pdfSource) as Plan;
    void import("@/lib/training-pdf").then(async ({ createTrainingPdf, previewTrainingPdf }) => {
      const blob = await createTrainingPdf(DAYS.map(day => ({
        label: day.label,
        activities: snapshot[day.id].map(value => displayEntry(value, snapshot.groups)),
      })));
      if (!cancelled) setPdfExport({ source: pdfSource, blob, preview: previewTrainingPdf });
    }).catch(() => { if (!cancelled) setPdfError(true); });
    return () => { cancelled = true; };
  }, [pdfSource, pdfRetry]);

  return (
    <div className="mx-auto max-w-5xl px-2 sm:px-0">
      {eyebrow ? <p className="text-display text-sm text-accent">{eyebrow}</p> : null}
      <h2 className="text-display mt-2 text-4xl sm:text-5xl">{title}</h2>
      <p className="mt-3 max-w-xl text-sm text-muted-foreground">{description}</p>

      <div className="mt-8 flex items-center justify-center gap-3" aria-label="Navegação dos dias do treino">
        <button
          type="button"
          onClick={() => changeDay(-1)}
          aria-label="Ver dia anterior"
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:border-primary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <ChevronLeft className="size-5" aria-hidden="true" />
        </button>

        <div
          className="flex min-h-[5.5rem] min-w-0 w-56 flex-col items-center justify-center rounded-xl border border-primary/50 bg-card px-5 py-3 text-center shadow-sm"
          aria-live="polite"
          aria-atomic="true"
        >
          <span className="text-display text-lg">{selectedDay.label}</span>
          <span className="mt-1 text-xs text-muted-foreground">
            {selectedDayActivities.length} {selectedDayActivities.length === 1 ? "atividade" : "atividades"}
          </span>
        </div>

        <button
          type="button"
          onClick={() => changeDay(1)}
          aria-label="Ver próximo dia"
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:border-primary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <ChevronRight className="size-5" aria-hidden="true" />
        </button>
      </div>

      <section aria-labelledby="training-groups-title" className="mt-8 rounded-lg border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <FolderPlus className="size-5 text-primary" aria-hidden="true" />
            <div>
              <h3 id="training-groups-title" className="text-display text-xl">Biblioteca de grupos</h3>
              <p className="mt-1 text-xs text-muted-foreground">Organize combinações de manobras e reutilize-as em diferentes dias.</p>
            </div>
          </div>
          <Button type="button" onClick={() => { setEditingGroupId(null); setGroupName(""); setGroupTrickSelection([]); setGroupEditorOpen(true); }}>
            <Plus className="mr-2 size-4" />Criar grupo
          </Button>
        </div>
        {plan.groups.length > 0 ? (
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {plan.groups.map(group => {
              const alreadyAdded = plan[day].includes(encodeGroupEntry(group.id));
              return (
                <li key={group.id} className="min-w-0 rounded-md border border-border p-4">
                  <div className="flex min-w-0 items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="break-words text-sm font-semibold">{group.name}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{group.tricks.length} manobras</p>
                      <p className="mt-2 break-words text-xs text-muted-foreground">{group.tricks.slice(0, 4).join(", ")}{group.tricks.length > 4 ? "…" : ""}</p>
                    </div>
                    <div className="flex shrink-0 gap-1">
                      <Button type="button" size="icon" variant="ghost" aria-label={"Editar grupo " + group.name} onClick={() => editGroup(group)}>
                        <Pencil className="size-4" />
                      </Button>
                      <Button type="button" size="icon" variant="ghost" aria-label={"Excluir grupo " + group.name} onClick={() => deleteGroup(group.id)}>
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </div>
                  <Button type="button" size="sm" variant="outline" className="mt-3 w-full" onClick={() => addGroupToDay(group)} disabled={alreadyAdded || plan[day].length >= 30}>
                    <Plus className="mr-1 size-3" />{alreadyAdded ? "Já adicionado neste dia" : "Adicionar à " + selectedDay.label}
                  </Button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-4 rounded-md border border-dashed border-border px-3 py-8 text-center text-sm text-muted-foreground">
            Sua biblioteca ainda está vazia. Crie um grupo para reunir manobras que você costuma treinar juntas.
          </p>
        )}
      </section>

      <div className="mt-6 grid min-w-0 gap-6 lg:grid-cols-[1fr_1.2fr]">
        <section
          aria-labelledby="training-builder-title"
          className="min-w-0 rounded-lg border border-border bg-card p-5"
        >
          <h3 id="training-builder-title" className="text-display text-xl">
            Monte o treino de {DAYS.find((item) => item.id === day)?.label}
          </h3>

          <label htmlFor="tipo-treino" className="mt-5 block text-display text-xs text-primary">
            1. Tipo de treino
          </label>
          <TooltipProvider delayDuration={350}>
            <Tooltip>
              <TooltipTrigger asChild>
                <select
                  id="tipo-treino"
                  value={trainingType}
                  onChange={(event) => {
                    const nextType = event.target.value as TrainingType;
                    setTrainingType(nextType);
                    setCategory(CATEGORIES[nextType][0]?.id ?? fallbackCategory.id);
                    setQuery("");
                    setActivityName("");
                  }}
                  className="mt-2 min-h-11 w-full rounded-md border border-border bg-background px-3 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:text-sm"
                >
                  {TRAINING_TYPES.map((type) => (
                    <option key={type.id} value={type.id}>{type.label}</option>
                  ))}
                </select>
              </TooltipTrigger>
              {trainingType === "FORTALECIMENTO" && (
                <TooltipContent
                  side="top"
                  align="start"
                  className="max-w-[calc(100vw-2rem)] whitespace-normal text-left leading-relaxed"
                >
                  O fortalecimento serve para que você previna lesões e tenha mais longevidade no seu rolê, tão importante quanto manobrar é ter longevidade
                </TooltipContent>
              )}
            </Tooltip>
          </TooltipProvider>

          <label htmlFor="categoria-treino" className="mt-5 block text-display text-xs text-primary">
            2. Categoria
          </label>
          <TooltipProvider delayDuration={350}>
            <Tooltip>
              <TooltipTrigger asChild>
                <select
                  id="categoria-treino"
                  value={selectedCategory.id}
                  onChange={(event) => {
                    setCategory(event.target.value);
                    setQuery("");
                    setActivityName("");
                  }}
                  className="mt-2 min-h-11 w-full rounded-md border border-border bg-background px-3 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:text-sm"
                >
                  {categories.map((item) => (
                    <option key={item.id} value={item.id}>{item.label}</option>
                  ))}
                </select>
              </TooltipTrigger>
              {trainingType === "FORTALECIMENTO" && selectedCategory.id === "condicionamento" && (
                <TooltipContent
                  side="top"
                  align="start"
                  className="max-w-[calc(100vw-2rem)] whitespace-normal text-left leading-relaxed"
                >
                  Condicionamento não se limita ao skate, fazer corridas leves na semana também te ajuda a ter aquele pique na hora das tricks e ter um gás absurdo
                </TooltipContent>
              )}
            </Tooltip>
          </TooltipProvider>

          {hasCatalog ? (
            <>
              <label htmlFor="busca-manobra" className="mt-5 block text-display text-xs text-primary">
                3. {isFlatTricks ? "Manobras de flat" : selectedCategory.label}
              </label>
              <input
                id="busca-manobra"
                value={query}
                maxLength={MAX_TEXT_LENGTH}
                title={TEXT_INPUT_HELP}
                onChange={(event) => setQuery(sanitizeTextInput(event.target.value))}
                placeholder={isFlatTricks ? "Buscar manobra..." : "Buscar exercício..."}
                className="mt-2 min-h-11 w-full rounded-md border border-border bg-background px-3 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:text-sm"
              />
              <ul
                aria-label={isFlatTricks ? "Manobras de flat disponíveis" : "Exercícios de fortalecimento disponíveis"}
                className="mt-3 max-h-[22rem] space-y-1 overflow-y-auto overscroll-contain pr-2 [scrollbar-width:thin] [-webkit-overflow-scrolling:touch]"
              >
                {tricks.map((trick) => {
                  const entry = encodeEntry({
                    type: trainingType,
                    category: selectedCategory.id,
                    name: trick.name,
                  });
                  const alreadyAdded = plan[day]?.includes(entry);
                  return (
                    <li key={trick.name}>
                      <button
                        type="button"
                        onClick={() => add(trick.name)}
                        disabled={alreadyAdded || plan[day].length >= 30}
                        className="flex min-h-11 w-full min-w-0 items-center justify-between gap-3 rounded-md px-3 py-2 text-left hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60"
                      >
                        <span className="min-w-0">
                          <span className="block break-words text-sm">{trick.name}</span>
                          <span className="text-[10px] uppercase tracking-widest text-muted-foreground">
                            {trick.family} · {trick.level}
                          </span>
                        </span>
                        <Plus className="size-4 shrink-0 text-primary" aria-hidden="true" />
                      </button>
                    </li>
                  );
                })}
                {tricks.length === 0 && (
                  <li className="px-3 py-6 text-center text-sm text-muted-foreground">
                    Nenhuma manobra encontrada.
                  </li>
                )}
              </ul>
            </>
          ) : (
            <>
              <label htmlFor="atividade-personalizada" className="mt-5 block text-display text-xs text-primary">
                3. Manobra ou atividade
              </label>
              <p className="mt-1 text-xs text-muted-foreground">
                Adicione os itens desta categoria ao treino do dia.
              </p>
              <div className="mt-2 flex min-w-0 flex-wrap gap-2 sm:flex-nowrap">
                <input
                  id="atividade-personalizada"
                  value={activityName}
                  maxLength={MAX_TEXT_LENGTH}
                  title={TEXT_INPUT_HELP}
                  onChange={(event) => setActivityName(cleanActivityName(event.target.value))}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      add(activityName);
                    }
                  }}
                  placeholder="Ex.: 50-50, 5-0..."
                  className="min-h-11 min-w-0 flex-1 rounded-md border border-border bg-background px-3 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:text-sm"
                />
                <Button
                  type="button"
                  onClick={() => add(activityName)}
                  disabled={!activityName.trim() || plan[day].length >= 30}
                  className="min-h-11 w-full shrink-0 sm:w-auto"
                >
                  <Plus className="mr-2 size-4" />
                  Adicionar
                </Button>
              </div>
            </>
          )}

          {hasCatalog && (
            <div className="mt-4 border-t border-border pt-4">
              <label htmlFor="atividade-flat" className="text-display text-xs text-primary">
                {isFlatTricks ? "Adicionar outra manobra de flat" : "Adicionar outro exercício"}
              </label>
              <div className="mt-2 flex min-w-0 flex-wrap gap-2 sm:flex-nowrap">
                <input
                  id="atividade-flat"
                  value={activityName}
                  maxLength={MAX_TEXT_LENGTH}
                  title={TEXT_INPUT_HELP}
                  onChange={(event) => setActivityName(cleanActivityName(event.target.value))}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      add(activityName);
                    }
                  }}
                  placeholder="Nome da manobra"
                  className="min-h-11 min-w-0 flex-1 rounded-md border border-border bg-background px-3 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:text-sm"
                />
                <Button
                  type="button"
                  onClick={() => add(activityName)}
                  disabled={!activityName.trim() || plan[day].length >= 30}
                  className="min-h-11 w-full shrink-0 sm:w-auto"
                >
                  <Plus className="mr-2 size-4" />
                  Adicionar
                </Button>
              </div>
            </div>
          )}
          {plan[day].length >= 30 && <p role="status" className="mt-3 text-sm text-muted-foreground">Limite de 30 atividades neste dia. Remova uma para adicionar outra.</p>}

        </section>

        <section
          aria-labelledby="weekly-plan-title"
          className="min-w-0 rounded-lg border border-border bg-card p-5"
        >
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
            <h3 id="weekly-plan-title" className="text-display text-xs text-primary">
              Treino de {selectedDay.label}
            </h3>
            <span className="text-xs text-muted-foreground">
              {total} {total === 1 ? "item" : "itens"} na semana
            </span>
          </div>

          {selectedDayActivities.length === 0 ? (
            <p className="mt-4 rounded-md border border-dashed border-border px-3 py-8 text-center text-sm text-muted-foreground">
              Dia de descanso. Adicione manobras ou atividades para montar seu treino.
            </p>
          ) : (
            <ul className="mt-4 flex flex-wrap gap-2">
              {selectedDayActivities.map((value, index) => {
                const groupId = decodeGroupEntry(value);
                const group = groupId ? plan.groups.find(item => item.id === groupId) : undefined;
                const entry = displayEntry(value, plan.groups);
                return (
                  <li
                    key={`${day}-${index}-${value}`}
                    className="flex max-w-full min-w-0 flex-wrap items-center gap-2 break-words rounded-full border border-border bg-secondary px-3 py-1 text-xs"
                  >
                    <span className="min-w-0">
                      {group ? (
                        <button type="button" onClick={() => setActiveGroupId(group.id)} className="block break-words text-left font-medium underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                          {entry.name}
                        </button>
                      ) : <span className="block break-words">{entry.name}</span>}
                      {entry.context && (
                        <span className="block text-[9px] uppercase tracking-wider text-muted-foreground">
                          {entry.context}
                        </span>
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() => remove(day, value)}
                      aria-label={`Remover ${entry.name} de ${selectedDay.label}`}
                      className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      <X className="size-3" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          <Button
            type="button"
            variant="outline"
            className="mt-5 min-h-11 w-full focus-visible:ring-2 focus-visible:ring-primary"
            onClick={() => setPlan(current => ({ ...emptyPlan(), groups: current.groups }))}
            disabled={total === 0}
          >
            <Trash2 className="mr-2 size-4" />
            Limpar cronograma
          </Button>
        </section>
      </div>
      <Dialog open={groupEditorOpen} onOpenChange={setGroupEditorOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingGroupId ? "Editar grupo" : "Criar grupo"}</DialogTitle>
            <DialogDescription>Escolha um nome e selecione as manobras que farão parte desta combinação.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <label htmlFor="nome-grupo" className="block text-sm font-medium">Nome do grupo</label>
            <input id="nome-grupo" value={groupName} maxLength={40} onChange={event => setGroupName(sanitizeGroupName(event.target.value))} placeholder="Ex.: Base, Flip, Sessão de rua" className="min-h-11 w-full rounded-md border border-border bg-background px-3 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:text-sm" />
            <p className="text-xs text-muted-foreground">Selecione de 1 a {MAX_GROUP_TRICKS} manobras.</p>
            <div className="max-h-64 space-y-1 overflow-y-auto pr-1">
              {sections.flatMap(section => section.tricks).map(trick => (
                <label key={trick.name} className="flex min-h-10 cursor-pointer items-center gap-3 rounded-md px-2 hover:bg-secondary">
                  <input type="checkbox" checked={groupTrickSelection.includes(trick.name)} disabled={!groupTrickSelection.includes(trick.name) && groupTrickSelection.length >= MAX_GROUP_TRICKS} onChange={event => setGroupTrickSelection(current => event.target.checked ? [...current, trick.name] : current.filter(name => name !== trick.name))} className="size-4 accent-primary" />
                  <span className="text-sm">{trick.name}</span>
                </label>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="button" onClick={saveGroup} disabled={!groupName.trim() || groupTrickSelection.length === 0}>{editingGroupId ? "Salvar alterações" : "Criar grupo"}</Button>
              <Button type="button" variant="outline" onClick={() => setGroupEditorOpen(false)}>Cancelar</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
      <Dialog open={!!activeGroupId} onOpenChange={open => { if (!open) setActiveGroupId(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{plan.groups.find(group => group.id === activeGroupId)?.name ?? "Grupo de manobras"}</DialogTitle>
            <DialogDescription>Manobras salvas neste grupo reutilizável.</DialogDescription>
          </DialogHeader>
          <ul className="max-h-[60vh] space-y-2 overflow-y-auto">
            {(plan.groups.find(group => group.id === activeGroupId)?.tricks ?? []).map((trick, index) => (
              <li key={trick} className="rounded-md border border-border px-3 py-2 text-sm">{index + 1}. {trick}</li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>
      <div className="mt-6 flex flex-col items-start gap-2 border-t border-border pt-5 sm:items-end">
        <Button
          type="button"
          className="min-h-11 w-full shadow-sm sm:w-auto"
          disabled={!pdfError && pdfExport?.source !== pdfSource}
          onClick={() => {
            if (pdfError) { setPdfRetry(value => value + 1); return; }
            if (pdfExport?.source === pdfSource) {
              void pdfExport.preview(pdfExport.blob).catch(() => toast.error("Não foi possível abrir a prévia. Tente novamente."));
            }
          }}
        >
          <Eye className="mr-2 size-4" aria-hidden="true" />
          {pdfError ? "Tentar gerar PDF novamente" : "Ver prévia em PDF"}
        </Button>
        <p className="text-xs text-muted-foreground" role="status">
          {pdfError ? "Não foi possível preparar o PDF." : pdfExport?.source !== pdfSource ? "Preparando PDF..." : "Abre sua semana em uma nova aba; lá você baixa o arquivo."}
        </p>
      </div>
    </div>
  );
}
        </section>

        <section
          aria-labelledby="weekly-plan-title"
          className="min-w-0 rounded-lg border border-border bg-card p-5"
        >
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
            <h3 id="weekly-plan-title" className="text-display text-xs text-primary">
              Treino de {selectedDay.label}
            </h3>
            <span className="text-xs text-muted-foreground">
              {total} {total === 1 ? "item" : "itens"} na semana
            </span>
          </div>

          {selectedDayActivities.length === 0 ? (
            <p className="mt-4 rounded-md border border-dashed border-border px-3 py-8 text-center text-sm text-muted-foreground">
              Dia de descanso. Adicione manobras ou atividades para montar seu treino.
            </p>
          ) : (
            <ul className="mt-4 flex flex-wrap gap-2">
              {selectedDayActivities.map((value, index) => {
                const groupId = decodeGroupEntry(value);
                const group = groupId ? plan.groups.find(item => item.id === groupId) : undefined;
                const entry = displayEntry(value, plan.groups);
                return (
                  <li
                    key={`${day}-${index}-${value}`}
                    className="flex max-w-full min-w-0 flex-wrap items-center gap-2 break-words rounded-full border border-border bg-secondary px-3 py-1 text-xs"
                  >
                    <span className="min-w-0">
                      {group ? (
                        <button type="button" onClick={() => setActiveGroupId(group.id)} className="block break-words text-left font-medium underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                          {entry.name}
                        </button>
                      ) : <span className="block break-words">{entry.name}</span>}
                      {entry.context && (
                        <span className="block text-[9px] uppercase tracking-wider text-muted-foreground">
                          {entry.context}
                        </span>
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() => remove(day, value)}
                      aria-label={`Remover ${entry.name} de ${selectedDay.label}`}
                      className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      <X className="size-3" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          <Button
            type="button"
            variant="outline"
            className="mt-5 min-h-11 w-full focus-visible:ring-2 focus-visible:ring-primary"
            onClick={() => setPlan(current => ({ ...emptyPlan(), groups: current.groups }))}
            disabled={total === 0}
          >
            <Trash2 className="mr-2 size-4" />
            Limpar cronograma
          </Button>
        </section>
      </div>
      <Dialog open={!!activeGroupId} onOpenChange={open => { if (!open) setActiveGroupId(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{plan.groups.find(group => group.id === activeGroupId)?.name ?? "Grupo de manobras"}</DialogTitle>
            <DialogDescription>Manobras salvas neste grupo reutilizável.</DialogDescription>
          </DialogHeader>
          <ul className="max-h-[60vh] space-y-2 overflow-y-auto">
            {(plan.groups.find(group => group.id === activeGroupId)?.tricks ?? []).map((trick, index) => (
              <li key={trick} className="rounded-md border border-border px-3 py-2 text-sm">{index + 1}. {trick}</li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>
      <div className="mt-6 flex flex-col items-start gap-2 border-t border-border pt-5 sm:items-end">
        <Button
          type="button"
          className="min-h-11 w-full shadow-sm sm:w-auto"
          disabled={!pdfError && pdfExport?.source !== pdfSource}
          onClick={() => {
            if (pdfError) { setPdfRetry(value => value + 1); return; }
            if (pdfExport?.source === pdfSource) {
              void pdfExport.preview(pdfExport.blob).catch(() => toast.error("Não foi possível abrir a prévia. Tente novamente."));
            }
          }}
        >
          <Eye className="mr-2 size-4" aria-hidden="true" />
          {pdfError ? "Tentar gerar PDF novamente" : "Ver prévia em PDF"}
        </Button>
        <p className="text-xs text-muted-foreground" role="status">
          {pdfError ? "Não foi possível preparar o PDF." : pdfExport?.source !== pdfSource ? "Preparando PDF..." : "Abre sua semana em uma nova aba; lá você baixa o arquivo."}
        </p>
      </div>
    </div>
  );
}
