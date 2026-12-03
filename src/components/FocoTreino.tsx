/* =========================================================
   FocoTreino — seção "O que quer treinar hoje?"
   ---------------------------------------------------------
   • Três cartões: Borda, Tricks solo e Alongamento.
   • A escolha fica salva neste navegador (brauza:treino-foco).
   • O cartão escolhido abre a rotina pronta daquele foco.
   • Só usa tokens semânticos do design system (sem cores fixas).
   ========================================================= */
import { useEffect, useState } from "react";
import { Check, StretchHorizontal, Sparkles, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { FOCOS, getFoco, type FocoId } from "@/data/foco-treino";

/** Chave do navegador onde a escolha fica salva. */
export const FOCO_STORAGE_KEY = "brauza:treino-foco";

const ICONES: Record<FocoId, typeof TrendingUp> = {
  borda: TrendingUp,
  "tricks-solo": Sparkles,
  alongamento: StretchHorizontal,
};

export function FocoTreino() {
  const [foco, setFoco] = useState<FocoId | null>(null);

  /* --- recupera a escolha salva (só depois de hidratar) --- */
  useEffect(() => {
    try {
      const salvo = localStorage.getItem(FOCO_STORAGE_KEY);
      if (salvo && getFoco(salvo)) setFoco(salvo as FocoId);
    } catch {
      /* storage indisponível */
    }
  }, []);

  const escolher = (id: FocoId) => {
    const proximo = foco === id ? null : id;
    setFoco(proximo);
    try {
      if (proximo) localStorage.setItem(FOCO_STORAGE_KEY, proximo);
      else localStorage.removeItem(FOCO_STORAGE_KEY);
    } catch {
      /* storage indisponível */
    }
  };

  const rotina = getFoco(foco);

  return (
    <section aria-labelledby="foco-treino-title" className="mx-auto max-w-5xl px-2 sm:px-0">
      <p className="text-display text-xs tracking-widest text-primary">Foco do dia</p>
      <h2 id="foco-treino-title" className="text-display mt-2 text-4xl sm:text-5xl">
        O que quer treinar hoje?
      </h2>

      <div className="mt-6 grid min-w-0 gap-4 sm:grid-cols-3">
        {FOCOS.map((f) => {
          const Icone = ICONES[f.id];
          const ativo = foco === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => escolher(f.id)}
              aria-pressed={ativo}
              className={cn(
                "min-h-11 min-w-0 rounded-lg border p-5 text-left shadow-button transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                ativo
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-foreground hover:border-primary",
              )}
            >
              <span className="flex items-center gap-2">
                <Icone className={cn("size-5 shrink-0", ativo ? "text-primary-foreground" : "text-primary")} />
                <span className="text-display text-xl leading-tight">{f.label}</span>
                {ativo && <Check className="ml-auto size-4 shrink-0" aria-hidden />}
              </span>
              <span
                className={cn(
                  "mt-2 block text-sm",
                  ativo ? "text-primary-foreground/80" : "text-muted-foreground",
                )}
              >
                {f.tagline}
              </span>
              <span
                className={cn(
                  "text-display mt-3 block text-xs uppercase tracking-widest",
                  ativo ? "text-primary-foreground/90" : "text-primary",
                )}
              >
                {f.duracao}
              </span>
            </button>
          );
        })}
      </div>

      {rotina && (
        <div className="mt-4 rounded-lg border border-border bg-card p-5">
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
            <span className="text-display text-xs text-primary">
              Rotina de {rotina.label.toLowerCase()}
            </span>
            <span aria-live="polite" className="text-xs text-muted-foreground">
              {rotina.duracao}
            </span>
          </div>

          <ol className="mt-4 space-y-3">
            {rotina.exercicios.map((e, i) => (
              <li key={e.nome} className="flex min-w-0 gap-3">
                <span
                  className={cn(
                    "text-display mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border border-primary/40 text-xs text-primary",
                  )}
                  aria-hidden
                >
                  {i + 1}
                </span>
                <span className="min-w-0">
                  <span className="text-display block text-base leading-tight">{e.nome}</span>
                  <span className="mt-1 block text-sm text-muted-foreground">{e.detalhe}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}
