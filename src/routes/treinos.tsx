/* =========================================================
    /treinos — cronograma de treinos
    ---------------------------------------------------------
    • O plano é salvo automaticamente no navegador.
    • Com conta, também existe cópia na nuvem.
    ========================================================= */
import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuth } from "@/lib/use-auth";
import { getMyAccount, saveMyPlan, type CloudPlan } from "@/lib/account.functions";
import { Cronograma, STORAGE_KEY } from "@/components/Cronograma";
import { emptyPlan, hasPlanActivities, normalizePlan, type Plan } from "@/lib/training-plan";
import { FocoTreino } from "@/components/FocoTreino";
import { VideosRecomendados } from "@/components/VideosRecomendados";
import { Button } from "@/components/ui/button";

/* Ocultação temporária dos cartões Borda, Tricks solo e Alongamento. */
const SHOW_TRAINING_FOCUS = false;

export const Route = createFileRoute("/treinos")({
  head: () => ({
    meta: [
      { title: "Meus treinos — Brauza Skate Co." },
      {
        name: "description",
        content:
          "Monte seu cronograma semanal de treinos de skate e deixe salvo na nuvem para treinar de qualquer aparelho.",
      },
      { property: "og:title", content: "Meus treinos — Brauza Skate Co." },
      {
        property: "og:description",
        content: "Seu cronograma de treinos de skate salvo na nuvem.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: TreinosPage,
});

function TreinosPage() {
  const { user, loading } = useAuth();
  const buscarConta = useServerFn(getMyAccount);
  const salvarPlano = useServerFn(saveMyPlan);

  // Dados da conta (cronograma salvo na nuvem)
  const conta = useQuery({
    queryKey: ["minha-conta", user?.id],
    queryFn: () => buscarConta(),
    enabled: !!user,
  });

  // Cache do navegador primeiro; a nuvem é cópia de segurança.
  const [plan, setPlan] = useState<Plan | null>(null);
  useEffect(() => {
    if (!conta.data || plan !== null) return;
    let cache: Plan | null = null;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) cache = JSON.parse(raw) as Plan;
    } catch {
      cache = null;
    }
    const temCache = hasPlanActivities(cache);
    setPlan(normalizePlan(temCache ? cache : conta.data.planData));
  }, [conta.data, plan]);

  const gravar = useMutation({
    mutationFn: (p: CloudPlan) => salvarPlano({ data: { plan: p } }),
    onError: () => toast.error("Salvo no navegador; a nuvem sincroniza depois."),
  });

  // Salva no navegador na hora e na nuvem pouco depois
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const alterar = (novo: Plan) => {
    setPlan(novo);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(novo));
    } catch {
      /* navegador bloqueou o armazenamento */
    }
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => gravar.mutate(novo), 800);
  };

  /* ---------- carregando ---------- */
  if (loading || (user && conta.isLoading)) {
    return (
      <main className="flex min-h-screen items-center justify-center pt-14">
        <p className="text-sm text-muted-foreground">Carregando seus treinos...</p>
      </main>
    );
  }

  /* ---------- sem conta: salva só no navegador ---------- */
  if (!user) {
    return (
      <main className="min-h-screen px-2 pt-20">
        {/* Reativar após revisar os cartões de foco (Borda, Tricks solo e Alongamento). */}
        {SHOW_TRAINING_FOCUS && (
          <div className="mb-12">
            <FocoTreino />
          </div>
        )}
        <Cronograma
          title="Meus treinos"
          eyebrow=""
          description="Escolha um dia e adicione manobras ou atividades. O alongamento começa na segunda-feira e pode ser removido."
        />

        {/* vídeos recomendados, no fim da página do cronograma */}
        <section className="mx-auto max-w-6xl px-4 py-16">
          <VideosRecomendados />
        </section>
      </main>
    );
  }

  /* ---------- com conta ---------- */
  return (
    <main className="min-h-screen px-2 pt-20">
      <div className="mx-auto max-w-6xl px-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/30 bg-card px-4 py-3">
          <p className="text-sm">Salvo no navegador e com cópia na sua conta.</p>
          <span className="text-xs text-muted-foreground">
            {gravar.isPending ? "Salvando..." : "Tudo salvo"}
          </span>
        </div>
      </div>

      {/* Reativar após revisar os cartões de foco (Borda, Tricks solo e Alongamento). */}
      {SHOW_TRAINING_FOCUS && (
        <div className="mb-12 mt-10">
          <FocoTreino />
        </div>
      )}

      <Cronograma
        value={plan ?? emptyPlan()}
        onChange={alterar}
        title="Meus treinos"
        eyebrow="Sua conta"
        description="Escolha um dia e adicione manobras ou atividades. O alongamento começa na segunda-feira e pode ser removido. O cronograma fica salvo na sua conta."
      />

      {/* vídeos recomendados, no fim da página do cronograma */}
      <section className="mx-auto max-w-6xl px-4 py-16">
        <VideosRecomendados />
      </section>
    </main>
  );
}
