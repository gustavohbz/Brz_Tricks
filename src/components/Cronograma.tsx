/* =========================================================
   CRONOGRAMA DE TREINOS
   ---------------------------------------------------------
   O usuário monta uma semana com manobras do catálogo e atividades de
   fortalecimento/preparação. O plano é salvo localmente ou na conta.
   Estado:
   • plan  → dias + marcador de inclusão padrão do alongamento
   • day   → dia selecionado para adicionar manobras
   • query → filtro de busca da lista de manobras
   ========================================================= */
import { useEffect, useMemo, useState } from "react";
import { Plus, Trash2, X } from "lucide-react";
import { sections } from "@/data/tricks";
import {
  emptyPlan,
  normalizePlan,
  PREPARATION_ACTIVITIES,
  STRENGTHENING_ACTIVITIES,
  type Plan,
  type PlanDay,
} from "@/lib/training-plan";
import { Button } from "@/components/ui/button";

/** Dias da semana usados como colunas do cronograma. */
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

/**
 * Props opcionais:
 * • value/onChange → modo controlado (plano vindo do banco, na página de perfil)
 * • sem props       → modo local, salvando no navegador (comportamento da home)
 */
export function Cronograma({
  value,
  onChange,
  title = "Cronograma de treinos",
  eyebrow = "Seu treino",
  description = "Escolha um dia, adicione manobras ou atividades e monte sua semana. O alongamento começa na segunda-feira e pode ser removido.",
}: {
  value?: Plan;
  onChange?: (plan: Plan) => void;
  title?: string;
  eyebrow?: string;
  description?: string;
} = {}) {
  const controlled = value !== undefined;
  const [localPlan, setLocalPlan] = useState<Plan>(emptyPlan);
  const plan = controlled ? normalizePlan(value) : localPlan;
  const setPlan = (updater: (p: Plan) => Plan) => {
    if (controlled) onChange?.(updater(plan));
    else setLocalPlan(updater);
  };
  const [day, setDay] = useState<PlanDay>(DAYS[0].id);
  const [query, setQuery] = useState("");

  /* --- carrega o que estiver salvo no navegador (só no modo local) --- */
  useEffect(() => {
    if (controlled) return;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setLocalPlan(normalizePlan(JSON.parse(raw)));
    } catch {
      /* ignora dados corrompidos */
    }
  }, [controlled]);

  /* --- salva a cada alteração (só no modo local) --- */
  useEffect(() => {
    if (controlled) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(localPlan));
    } catch {
      /* storage indisponível */
    }
  }, [controlled, localPlan]);

  /* --- catálogo de manobras e atividades filtrado pela busca --- */
  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const activities = [
      ...STRENGTHENING_ACTIVITIES,
      ...PREPARATION_ACTIVITIES,
      ...sections.flatMap((s) =>
        s.tricks.map((t) => ({ name: t.name, level: t.level, family: s.title })),
      ),
    ];
    return activities.filter((item) => !q || item.name.toLowerCase().includes(q));
  }, [query]);

  const add = (name: string) =>
    setPlan((p) =>
      p[day]?.includes(name) ? p : { ...p, [day]: [...(p[day] ?? []), name] },
    );

  const remove = (d: PlanDay, name: string) =>
    setPlan((p) => ({ ...p, [d]: (p[d] ?? []).filter((n) => n !== name) }));

  const total = DAYS.reduce((acc, d) => acc + plan[d.id].length, 0);

  return (
    <div className="mx-auto max-w-5xl px-2 sm:px-0">
      <p className="text-display text-sm text-accent">{eyebrow}</p>
      <h2 className="text-display mt-2 text-4xl sm:text-5xl">{title}</h2>
      <p className="mt-3 max-w-xl text-sm text-muted-foreground">{description}</p>
      <p className="mt-2 max-w-xl text-xs text-muted-foreground">
        Alongamento é incluído no início da semana e pode ser removido quando quiser.
      </p>

      {/* --- seletor de dia --- */}
      <div className="mt-8 flex flex-wrap gap-2">
        {DAYS.map((d) => (
          <button
            key={d.id}
            type="button"
            onClick={() => setDay(d.id)}
            aria-pressed={day === d.id}
            className={`text-display min-h-11 rounded-full border px-4 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
              day === d.id
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-muted-foreground hover:border-primary"
            }`}
          >
            {d.label}
            {(plan[d.id]?.length ?? 0) > 0 && (
              <span className="ml-2 text-xs opacity-70">{plan[d.id]?.length}</span>
            )}
          </button>
        ))}
      </div>

      <div className="mt-6 grid min-w-0 gap-6 lg:grid-cols-[1fr_1.2fr]">
        {/* --- coluna 1: catálogo de manobras ---
            Em telas grandes a altura vem da coluna "Sua semana": height 0 +
            min-height 100% faz o card ocupar a linha inteira sem esticar as
            manobras; a lista (flex-1) preenche o espaço e rola internamente. */}
        <div className="flex min-h-0 min-w-0 flex-col rounded-lg border border-border bg-card p-5 lg:h-0 lg:min-h-full lg:overflow-hidden">
          <label htmlFor="busca-manobra" className="text-display text-xs text-primary">
            Adicionar manobra ou atividade
          </label>
          <input
            id="busca-manobra"
            value={query}
            onChange={(e) => setQuery(e.target.value.slice(0, 60))}
            placeholder="Buscar manobra ou atividade..."
            className="mt-2 w-full rounded-md border border-border bg-background px-3 py-2 text-base outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary sm:text-sm"
          />

          <ul
            aria-label="Manobras e atividades disponíveis para adicionar"
            className="mt-4 min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain pr-2 max-h-[22rem] lg:max-h-none [scrollbar-color:hsl(var(--primary))_transparent] [scrollbar-width:thin] [-webkit-overflow-scrolling:touch]"
            tabIndex={0}
          >
            {results.map((t) => {
              const added = plan[day]?.includes(t.name);
              return (
                <li key={t.name}>
                  <button
                    type="button"
                    onClick={() => add(t.name)}
                    disabled={added}
                    className="flex min-h-11 min-w-0 w-full items-center justify-between gap-3 rounded-md border border-transparent px-3 py-2 text-left transition-colors hover:border-border hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60"
                  >
                    <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 break-words">
                      <span className="min-w-0 break-words text-sm">{t.name}</span>
                      <span className="max-w-full whitespace-normal break-words text-[10px] uppercase tracking-widest text-muted-foreground">
                        {t.family}
                      </span>
                    </span>
                    <Plus className="size-4 shrink-0 text-primary" />
                  </button>
                </li>
              );
            })}
            {results.length === 0 && (
              <li className="px-3 py-6 text-center text-sm text-muted-foreground">
                Nenhuma manobra ou atividade encontrada.
              </li>
            )}
          </ul>
        </div>

        {/* --- coluna 2: a semana montada --- */}
        <div className="rounded-lg border border-border bg-card p-5">
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
            <span className="text-display text-xs text-primary">Sua semana</span>
            <span aria-live="polite" aria-atomic="true" className="text-xs text-muted-foreground">
              {total} {total === 1 ? "item" : "itens"}
            </span>
          </div>

          <div className="mt-4 space-y-4">
            {DAYS.map((d) => (
              <div key={d.id} className="border-b border-border pb-3 last:border-0">
                <p className="text-display text-lg">{d.label}</p>
                {(plan[d.id]?.length ?? 0) === 0 ? (
                  <p className="mt-1 text-xs text-muted-foreground">Descanso</p>
                ) : (
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {(plan[d.id] ?? []).map((name) => (
                      <li
                        key={name}
                        className="flex max-w-full min-w-0 flex-wrap items-center gap-2 break-words rounded-full border border-border bg-secondary px-3 py-1 text-xs"
                      >
                        {name}
                        <button
                          type="button"
                          onClick={() => remove(d.id, name)}
                          aria-label={`Remover ${name} de ${d.label}`}
                          className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                          <X className="size-3" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>

          <Button
            type="button"
            variant="outline"
            className="mt-5 min-h-11 w-full focus-visible:ring-2 focus-visible:ring-primary"
            onClick={() => setPlan(() => emptyPlan())}
            disabled={total === 0}
          >
            <Trash2 className="mr-2 size-4" />
            Limpar cronograma
          </Button>
        </div>
      </div>
    </div>
  );
}
