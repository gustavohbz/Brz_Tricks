/* =========================================================
   PÁGINA INICIAL  ( / )
   ---------------------------------------------------------
   Landing page completa da wiki de manobras.
   Ordem do arquivo:
     1) IMPORTS
     2) ROUTE + SEO            → registro da rota "/" e metatags
     3) TrickHoverPreview      → popup que abre no HOVER (com vídeo)
     4) TrickRoadmap           → linha do tempo de pré-requisitos
     5) Index()                → a página em si (estado + seções)
   Todo o CONTEÚDO vem de src/data/tricks.ts — aqui só tem UI.
   Documentação completa: DOCUMENTACAO.md
   ========================================================= */

/* =========================================================
   1) IMPORTS
   ========================================================= */
import { createFileRoute, Link } from "@tanstack/react-router"; // registra o arquivo como rota + links internos
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react"; // hooks usados nesta página
import { ArrowUpRight, ChevronDown, PlayCircle } from "lucide-react"; // ícones



import { getRoadmap, categoriaLabel, sections, type Trick } from "@/data/tricks";
import { TrickCategoryTabs } from "@/components/TrickCategoryTabs";
import { Dicas } from "@/components/Dicas"; // seção de curiosidades e dicas
import { AdvertisingBanner } from "@/components/AdvertisingBanner";
import { Fundamentos } from "@/components/Fundamentos";
import { AnimatedCollapse } from "@/components/AnimatedCollapse";
import { useScrollReveal } from "@/components/use-scroll-reveal";
import { Feedback } from "@/components/Feedback";
import { Pistas } from "@/components/Pistas"; // seção de pistas de skate (mapa + comentários)
import { VideosRecomendados } from "@/components/VideosRecomendados"; // seção de vídeos recomendados
import {
  useTrickVideos,
  youtubeEmbed,
  isValidVideoUrl,
  normalizeYouTubeVideoUrl,
} from "@/lib/trick-videos"; // links de vídeo salvos pelo usuário
import { validateTrickVideoUrl } from "@/lib/trick-videos.functions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";

/* =========================================================
   2) ROUTE + SEO
   O nome do arquivo define a URL: index.tsx => "/".
   head() alimenta <title> e as metatags (Google + preview em redes).
   ========================================================= */
/* Reativar após a revisão manual da seção de curiosidades e dicas. */
const SHOW_DICAS_SECTION = false;

export const Route = createFileRoute("/")({

  head: () => ({
    meta: [
      { title: "BRZ Tricks | Sua plataforma de Skate" },
      {
        name: "description",
        content:
          "Aprenda fundamentos e explore 25 manobras de skate explicadas passo a passo.",
      },
      { property: "og:title", content: "Brauza Skate Co. | De Skatista para Skatista" },
      {
        property: "og:description",
        content: "Guia iniciante de skate com 30 manobras explicadas passo a passo.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

/* =========================================================
   3) TrickHoverPreview — popup de HOVER (com vídeo)
   Renderizado dentro de <HoverCard> (ver seção 3 da página).
   Se a manobra tiver `video`, toca em loop/mudo; senão mostra
   o placeholder "Vídeo em breve".
   ========================================================= */
function TrickHoverPreview({ trick, videoUrl }: { trick: Trick; videoUrl?: string | undefined }) {
  // link colado pelo usuário tem prioridade sobre o do arquivo de dados
  const src = normalizeYouTubeVideoUrl(videoUrl) ?? normalizeYouTubeVideoUrl(trick.video) ?? "";
  const embed = src ? youtubeEmbed(src) : null;

  return (
    <HoverCardContent
      side="top"
      align="center"
      className="w-72 border-border bg-popover p-0 overflow-hidden"
    >
      {/* --- área de vídeo --- */}
      <div className="aspect-video w-full bg-secondary">
        {embed ? (
          <iframe
            src={embed}
            title={trick.name}
            allow="autoplay; encrypted-media"
            className="size-full"
          />
        ) : (
          <div className="flex size-full flex-col items-center justify-center gap-1 text-muted-foreground">
            <PlayCircle className="size-7" />
            <span className="text-[10px] uppercase tracking-widest">Vídeo em breve</span>
          </div>
        )}
      </div>

      {/* --- texto --- */}
      <div className="p-4">
        <span className="text-display text-xs text-primary">{trick.level}</span>
        <p className="text-display text-xl leading-tight">{trick.name}</p>
        <p className="mt-1 text-xs text-muted-foreground">{trick.desc}</p>
        <p className="mt-3 text-[10px] uppercase tracking-widest text-accent">
          Clique para ver o roadmap
        </p>
      </div>
    </HoverCardContent>
  );
}

/* =========================================================
   4) TrickRoadmap — linha do tempo de pré-requisitos
   Busca a lista em roadmaps (src/data/tricks.ts).
   Sem roadmap cadastrado => não renderiza nada (return null).
   O último ponto é destacado: é a manobra alvo.
   ========================================================= */
/* Roadmap oculto temporariamente para revisão individual dos pré-requisitos. */
const SHOW_TRICK_ROADMAP = false;

function TrickRoadmap({
  name,
  onSelect,
}: {
  name: string;
  onSelect: (trick: Trick) => void;
}) {
  const steps = getRoadmap(name); // ex.: Kickflip => ["Ollie firme", ...]
  if (steps.length === 0) return null;

  const findPrerequisite = (step: string) => {
    const aliases: Record<string, string> = {
      "ollie firme": "Ollie",
      "ollie em movimento": "Ollie",
      "ollie nivelado": "Ollie",
      "fakie ollie": "Fakie Ollie",
      "pop shove-it": "Pop Shove-it",
      "360 shove-it": "360 Shove-it",
    };
    const name = aliases[step.toLocaleLowerCase("pt-BR")] ?? step;
    return sections.flatMap((section) => section.tricks).find(
      (trick) => trick.name.toLocaleLowerCase("pt-BR") === name.toLocaleLowerCase("pt-BR"),
    );
  };


  return (
    <div className="mt-6 border-t border-border pt-5">
      <p className="text-display text-xs text-accent">Roadmap até a manobra</p>

      <ol className="relative mt-4 space-y-4 pl-5">
        {/* linha vertical */}
        <span className="absolute left-[5px] top-2 bottom-2 w-px bg-border" />
        {steps.map((step, i) => (
          <li key={step} className="relative flex items-center gap-3">
            <span
              className={`absolute -left-5 size-[11px] rounded-full border-2 ${
                i === steps.length - 1
                  ? "border-primary bg-primary"
                  : "border-muted-foreground bg-background"
              }`}
            />
            <span className="text-xs text-muted-foreground">
              {String(i + 1).padStart(2, "0")}
            </span>
            {findPrerequisite(step) ? (
              <button
                type="button"
                onClick={() => onSelect(findPrerequisite(step)!)}
                className="min-h-11 rounded-sm text-left text-sm text-primary underline decoration-primary/50 underline-offset-4 hover:decoration-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                aria-label={`Ver pré-requisito: ${findPrerequisite(step)!.name}`}
              >
                {step}
              </button>
            ) : (
              <span className="text-sm">{step}</span>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}

/* =========================================================
   4.5) TrickVideoField — player + campo para colar o link
   O link é salvo no navegador (localStorage) por manobra e
   aparece também no popup de hover.
   ========================================================= */
function TrickVideoField({
  trick,
  videoUrl,
  onSave,
  onRemove,
}: {
  trick: Trick;
  videoUrl?: string | undefined;
  onSave: (url: string) => void;
  onRemove: () => void;
}) {
  const current = normalizeYouTubeVideoUrl(videoUrl) ?? normalizeYouTubeVideoUrl(trick.video) ?? "";
  const [draft, setDraft] = useState(videoUrl ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const validateVideo = useServerFn(validateTrickVideoUrl);

  // ao trocar de manobra, recarrega o campo com o link daquela manobra
  useEffect(() => {
    setDraft(videoUrl ?? "");
    setError("");
  }, [trick.name, videoUrl]);

  const embed = current ? youtubeEmbed(current) : null;

  const save = async () => {
    const value = draft.trim();
    if (!value) {
      onRemove();
      setError("");
      return;
    }
    if (!isValidVideoUrl(value)) {
      setError("Use um link válido de vídeo do YouTube.");
      return;
    }
    setError("");
    setSaving(true);
    try {
      const result = await validateVideo({ data: { url: value } });
      onSave(result.url);
    } catch {
      setError("Não foi possível validar. Informe um link válido de vídeo do YouTube.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-2">
      {/* --- player --- */}
      {current ? (
        embed ? (
          <iframe
            src={embed}
            title={trick.name}
            allow="autoplay; encrypted-media; fullscreen"
            className="aspect-video w-full rounded-md bg-secondary"
          />
        ) : null
      ) : (
        <div className="flex aspect-video w-full flex-col items-center justify-center gap-1 rounded-md bg-secondary text-muted-foreground">
          <PlayCircle className="size-7" />
          <span className="text-[10px] uppercase tracking-widest">Sem vídeo ainda</span>
        </div>
      )}

      {/* --- campo do link --- */}
      <div className="mt-3 rounded-md border border-border p-3">
        <label
          htmlFor={`link-${trick.name}`}
          className="text-display text-xs text-primary"
        >
          Link do vídeo desta manobra
        </label>
        <div className="mt-2 flex gap-2">
          <input
            id={`link-${trick.name}`}
            value={draft}
            onChange={(e) => setDraft(e.target.value.slice(0, 500))}
            onKeyDown={(e) => e.key === "Enter" && save()}
            placeholder="https://youtube.com/watch?v=..."
            className="min-w-0 flex-1 rounded-md border border-border bg-background px-3 py-2 text-base outline-none focus:border-primary sm:text-sm"
          />
          <Button onClick={save} disabled={saving} className="text-display shrink-0">
            {saving ? "Validando..." : "Salvar"}
          </Button>
        </div>
        {error ? (
          <p className="mt-2 text-xs text-destructive">{error}</p>
        ) : (
          <p className="mt-2 text-[11px] text-muted-foreground">
            Aceita links de vídeos do YouTube, incluindo Shorts. Salvo neste navegador.
          </p>
        )}
        {videoUrl && (
          <button
            onClick={() => {
              setDraft("");
              onRemove();
            }}
            className="mt-2 text-[11px] uppercase tracking-widest text-muted-foreground hover:text-primary"
          >
            Remover link
          </button>
        )}
      </div>
    </div>
  );
}

/* =========================================================
   5) PÁGINA
   ---------------------------------------------------------
   ESTADO (hooks):
   • started → sempre true: todo o conteúdo aparece direto.
     "Confira" apenas rola até os fundamentos.
   • trick   → manobra selecionada. null = modal fechado;
     objeto = modal aberto com aquela manobra.
   FUNÇÃO:
   • go(id)  → rolagem suave até a <section> com aquele id.
   ========================================================= */
function Index() {
  const started = true;
  const [trick, setTrick] = useState<Trick | null>(null);
  // mapa { manobra: link } salvo no navegador, editado dentro do popup
  const { videos, setVideo, removeVideo } = useTrickVideos();

  // rola suavemente até a seção pedida (usado pelo CTA e pelos 3 cards)
  const go = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "start" });
    // fallback: alguns contextos (iframe do preview) ignoram scrollIntoView
    const top = el.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top, behavior: "smooth" });
  };

  // ao liberar a trilha, espera a renderização antes de rolar




  const [manobrasAbertas, setManobrasAbertas] = useState(false);
  const revealRef = useScrollReveal();

  return (
    <main ref={revealRef} className="min-h-screen bg-background pt-14 font-sans text-foreground">
      <AdvertisingBanner />
      {/* =====================================================
          SEÇÃO 1 — WELCOME
          ===================================================== */}
      <section className="surface-asphalt relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-4 text-center sm:px-6">
        {/* Logo de fundo: transparente e desfocada atrás do texto de boas-vindas */}
        <img
          src="/icon-512.png"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 w-[min(90vw,720px)] -translate-x-1/2 -translate-y-1/2 opacity-20 blur-sm"
        />
        <div className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:repeating-linear-gradient(90deg,transparent_0_38px,currentColor_38px_39px)]" />
        <h1 className="text-display relative mt-4 text-5xl leading-[0.95] sm:text-8xl md:text-9xl">
          BRZ
          <br />
          <span className="text-primary">TRICKS</span>
        </h1>
        <div className="relative mt-6 w-full max-w-3xl rounded-xl border border-border/70 bg-card/90 px-5 py-6 text-left shadow-xl backdrop-blur-sm sm:px-8 sm:py-7">
          <p className="text-base leading-relaxed text-card-foreground">
            Sabe o que os skatistas que evoluem têm em comum? Eles treinam com propósito.
          </p>
          <p className="mt-4 text-base leading-relaxed text-card-foreground">
            Skate também se treina. Não basta acertar uma manobra uma vez: evoluir é praticar fundamentos, trabalhar suas manobras, acompanhar seu progresso e chegar a cada sessão com um novo objetivo.
          </p>
          <p className="mt-4 text-base leading-relaxed text-card-foreground">
            Na BRZ Tricks, você organiza seus treinos, desenvolve consistência e transforma cada rolê em um passo concreto rumo à próxima conquista.
          </p>
          <p className="mt-4 text-base font-semibold leading-relaxed text-card-foreground">
            Chegou a hora de tirar sua evolução do papel.
          </p>
        </div>

        <div className="relative mt-10 flex flex-col items-center gap-3">
          <Button
            size="lg"
            onClick={() => go("secao-fundamentos")}
            className="text-display ring-glow h-14 px-10 text-lg"
          >
            Comece a EVOLUIR agora!
          </Button>
        </div>

        <ChevronDown className="relative mt-08 size-6 animate-bounce text-primary" />
      </section>

      {started && (
        <>
          {/* =================================================
              SEÇÃO 5 — CRONOGRAMA DE TREINOS
              ================================================= */}
          <section id="cronograma" className="border-t border-border px-4 py-16 sm:px-6 sm:py-24">
            {/* Chamada para a área de treinos (cronograma salvo na conta) */}
            <div data-reveal="" className="mx-auto max-w-2xl text-center">
              <p className="text-display text-xs tracking-widest text-primary">
                Seu treino
              </p>
              <h2 className="text-display mt-2 text-5xl">Cronograma de treinos</h2>
              <p className="mt-4 text-sm text-muted-foreground">
                Monte sua semana escolhendo as manobras que quer treinar. Com uma
                conta, o cronograma fica salvo na nuvem e você abre de qualquer
                aparelho.
              </p>
              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <Button asChild className="text-display">
                  <Link to="/treinos">Montar meu cronograma</Link>
                </Button>
              </div>
            </div>
          </section>

          {/* =================================================
              SEÇÃO 2 — TRICKS E FUNDAMENTOS
              Agrupa os Fundamentos e a trilha de manobras
              (Ollies, Variais e Flip's) em uma seção só.
              ================================================= */}
          <section
            id="secao-fundamentos"
            aria-labelledby="tricks-fundamentos-title"
            className="scroll-mt-14 border-t border-border px-4 py-16 sm:px-6 sm:py-20"
          >
            <div data-reveal="" className="mx-auto max-w-5xl">
              <p className="text-display text-sm text-accent">EXPLORE NO SEU RITMO</p>
              <h2 id="tricks-fundamentos-title" className="text-display mt-2 text-4xl sm:text-5xl">
                Tricks e fundamentos
              </h2>
              <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
                Comece pelos fundamentos e avance pela trilha de manobras, não há certo nem errado, apenas comece !
              </p>

              <div className="mt-8 space-y-4">
                <Fundamentos
                  onGoToManobras={() => {
                    setManobrasAbertas(true);
                    requestAnimationFrame(() => go("manobras"));
                  }}
                />

                {/* Trilha de iniciantes: inclui Ollies, Variais e Flip's */}
                <div id="manobras" className="scroll-mt-14">
                  <h3 id="manobras-title" className="sr-only">
                    Manobras
                  </h3>
                  <button
                    type="button"
                    aria-expanded={manobrasAbertas}
                    aria-controls="manobras-content"
                    aria-label={`${manobrasAbertas ? "Recolher" : "Expandir"} Manobras`}
                    onClick={() => setManobrasAbertas((v) => !v)}
                    className="flex min-h-16 w-full min-w-0 items-center justify-between gap-4 rounded-lg border border-border bg-card px-5 py-4 text-left transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary motion-reduce:transition-none"
                  >
                    
                    <span className="min-w-0 flex-1">
                      <span className="text-display block text-sm text-accent">
                        Trilha de iniciantes
                      </span>
                      <span className="text-display mt-1 block break-words text-3xl sm:text-4xl">
                        Manobras
                      </span>
                      <span className="mt-2 block text-sm leading-relaxed text-muted-foreground">
                        Escolha a categoria que quiser ver. Mais manobras em breve.
                      </span>
                    </span>
                    <ChevronDown
                      aria-hidden="true"
                      className={`size-6 shrink-0 text-primary transition-transform duration-200 motion-reduce:transition-none ${manobrasAbertas ? "rotate-180" : ""}`}
                    />
                  </button>

                  <AnimatedCollapse id="manobras-content" open={manobrasAbertas} spaced>
                    <TrickCategoryTabs
                      onNavigate={go}
                      renderTrick={(t, i) => (
                        <HoverCard key={t.name} openDelay={120} closeDelay={80}>
                          <HoverCardTrigger asChild>
                            <button
                              onClick={() => setTrick(t)}
                              className="min-w-0 break-words rounded-md border border-border bg-card px-4 py-5 text-left transition-all hover:border-primary hover:bg-secondary"
                            >
                              <span className="text-xs text-muted-foreground">
                                {String(i + 1).padStart(2, "0")}
                              </span>
                              <span className="text-display mt-1 block text-lg leading-tight">
                                {t.name}
                              </span>
                              <span className="text-display mt-1 block text-[10px] uppercase tracking-widest text-accent">
                                {categoriaLabel[t.categoria]}
                              </span>
                            </button>
                          </HoverCardTrigger>
                          <TrickHoverPreview trick={t} videoUrl={videos[t.name]} />
                        </HoverCard>
                      )}
                    />
                  </AnimatedCollapse>
                </div>
              </div>
            </div>
          </section>


          {/* =================================================
              SEÇÃO 6 — PISTAS DE SKATE (mapa + comentários)
              ================================================= */}
          <section id="pistas" data-reveal="" className="border-t border-border px-4 py-16 sm:px-6 sm:py-24">
            <Pistas />
          </section>

          {/* Seção temporariamente comentada para revisão manual do conteúdo. */}
          {SHOW_DICAS_SECTION && (
            <section id="dicas" className="border-t border-border px-4 py-16 sm:px-6 sm:py-24">
              <Dicas />
            </section>
          )}

          {/* =================================================
              SEÇÃO 8 — VÍDEOS RECOMENDADOS (prévia + player)
              ================================================= */}
          <section id="videos" data-reveal="" className="border-t border-border px-4 py-16 sm:px-6 sm:py-24">
            <VideosRecomendados />
          </section>




          <section
            aria-labelledby="feedback-cta-title"
            data-reveal=""
            className="border-t border-border px-4 py-14 sm:px-6 sm:py-16"
          >
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-display text-xs tracking-widest text-primary">
                Sua voz importa
              </p>
              <h2 id="feedback-cta-title" className="text-display mt-2 text-3xl sm:text-4xl">
                O BRZ Tricks também é seu.
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                Tem uma ideia, encontrou um problema ou sente falta de algo? Seu feedback ajuda
                a construir uma plataforma cada vez melhor para a comunidade do skate.
              </p>
            </div>
            <div className="mx-auto mt-8 max-w-xl">
              <Feedback />
            </div>
          </section>

          {/* =================================================
              FOOTER
              ================================================= */}
          <footer className="border-t border-border px-4 py-10 sm:px-6 sm:py-12">
            <div className="mx-auto grid max-w-6xl gap-10 md:grid-cols-2">
              <address className="not-italic md:text-right">
                <h2 className="text-display text-xl text-primary">Gustavo Brauza</h2>
                <p className="mt-2 text-sm text-muted-foreground">Idealizador da BRZ, skatista, desenvolvedor e amante do skate</p>
                <div className="mt-4 flex flex-col gap-3 text-sm md:items-end">
                  <a
                    href="https://www.instagram.com/gustavohsbb/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-muted-foreground transition-colors hover:text-primary"
                  >
                    Instagram: @brauzaskt
                  </a>
                  <a
                    href="mailto:gustavosantosgmn@gmail.com"
                    className="break-all text-muted-foreground transition-colors hover:text-primary"
                  >
                    gustavosantosgmn@gmail.com
                  </a>
                </div>
              </address>

              <nav aria-label="Acesso rápido" className="md:w-fit md:justify-self-end">
                <h2 className="text-display text-xl text-primary">Acesso rápido</h2>
                <ul className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
                  <li><a className="text-muted-foreground transition-colors hover:text-primary" href="#secao-fundamentos">Fundamentos e manobras</a></li>
                  <li><a className="text-muted-foreground transition-colors hover:text-primary" href="#cronograma">Cronograma</a></li>
                  <li><a className="text-muted-foreground transition-colors hover:text-primary" href="#pistas">Pistas</a></li>
                  {SHOW_DICAS_SECTION && (<li><a className="text-muted-foreground transition-colors hover:text-primary" href="#dicas">Dicas</a></li>)}
                  <li><a className="text-muted-foreground transition-colors hover:text-primary" href="#videos">Vídeos</a></li>
                  <li><a className="text-muted-foreground transition-colors hover:text-primary" href="#feedback">Feedback</a></li>
                  {/* Acesso rápido a Perfil oculto enquanto a página estiver desativada. */}
                  <li><Link className="text-muted-foreground transition-colors hover:text-primary" to="/treinos">Meus treinos</Link></li>
                </ul>
              </nav>
            </div>
          </footer>
        </>
      )}

      {/* =====================================================
          MODAL — detalhes + passos + roadmap
          ===================================================== */}
      <Dialog open={!!trick} onOpenChange={(o) => !o && setTrick(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto border-border bg-popover">
          {trick && (
            <>
              <DialogHeader>
                <DialogTitle className="text-display break-words pr-12 text-3xl">{trick.name}</DialogTitle>
              </DialogHeader>

              {/* Mantém a sessão de vídeo; os passos de ensino ficam removidos. */}
              <TrickVideoField
                trick={trick}
                videoUrl={videos[trick.name]}
                onSave={(url) => setVideo(trick.name, url)}
                onRemove={() => removeVideo(trick.name)}
              />

              {/* Roadmap oculto temporariamente para revisão; reativar após atualizar os dados. */}
              {SHOW_TRICK_ROADMAP && (
                <TrickRoadmap name={trick.name} onSelect={setTrick} />
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </main>
  );
}
