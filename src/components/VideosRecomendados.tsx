/* =========================================================
   VÍDEOS RECOMENDADOS
   ---------------------------------------------------------
   Seção da página inicial: lista os vídeos de src/data/videos.ts.
   Cada card mostra a capa do YouTube (previewzinha). Ao clicar,
   a capa vira o player do próprio YouTube e o vídeo começa ali
   mesmo, sem sair do site.
   ========================================================= */
import { useEffect, useState } from "react";
import { ExternalLink, PlayCircle } from "lucide-react";
import { recommendedVideos } from "@/data/videos";
import { youtubeEmbed, youtubeThumb } from "@/lib/trick-videos";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
  type CarouselApi,
} from "@/components/ui/carousel";

export function VideosRecomendados() {
  // qual preview virou player (null = todas mostrando a capa)
  const [playing, setPlaying] = useState<string | null>(null);
  const [api, setApi] = useState<CarouselApi>();

  // pausa o player embutido ao navegar para outro slide
  useEffect(() => {
    if (!api) return;
    const onSelect = () => setPlaying(null);
    api.on("select", onSelect);
    return () => {
      api.off("select", onSelect);
    };
  }, [api]);

  return (
    <div className="mx-auto max-w-5xl">
      <Carousel
        setApi={setApi}
        opts={{ align: "start", loop: recommendedVideos.length > 1 }}
        aria-label="Vídeos recomendados"
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="text-display text-sm text-accent">Assista</p>
            <h2 className="text-display mt-2 text-4xl sm:text-5xl">Vídeos recomendados</h2>
            <p className="mt-2 max-w-lg text-sm text-muted-foreground">
              Uma seleção de vídeos para ver antes ou depois do treino. Clique na prévia
              para assistir aqui mesmo.
            </p>
          </div>

          {recommendedVideos.length > 1 ? (
            <div className="flex items-center gap-2">
              <CarouselPrevious
                aria-label="Vídeo anterior"
                className="static size-10 translate-y-0 rounded-md"
              />
              <CarouselNext
                aria-label="Próximo vídeo"
                className="static size-10 translate-y-0 rounded-md"
              />
            </div>
          ) : null}
        </div>

        <CarouselContent className="mt-10 items-stretch">
          {recommendedVideos.map((video) => {
            const embed = youtubeEmbed(video.url);
            const thumb = youtubeThumb(video.url);
            const isPlaying = playing === video.id && !!embed;

            return (
              <CarouselItem key={video.id} className="flex basis-full sm:basis-1/2">
                <article className="shadow-street flex w-full min-w-0 flex-col overflow-hidden rounded-lg border border-border bg-card">
                  {/* --- previewzinha / player ---
                      A capa fica em absolute dentro de um bloco 16:9 fixo:
                      assim a altura do vídeo não depende da imagem nem muda
                      quando o player entra no lugar da capa. */}
                  <div className="relative aspect-video w-full shrink-0 bg-secondary">
                    {isPlaying ? (
                      <iframe
                        src={`${embed}?autoplay=1&rel=0`}
                        title={video.title}
                        allow="autoplay; encrypted-media; fullscreen"
                        className="size-full"
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => setPlaying(video.id)}
                        aria-label={`Assistir ${video.title}`}
                        className="group absolute inset-0 block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
                      >
                        {thumb ? (
                          <img
                            src={thumb}
                            alt=""
                            loading="lazy"
                            className="size-full object-cover"
                          />
                        ) : null}
                        <span className="absolute inset-0 flex items-center justify-center bg-secondary/70 transition-colors group-hover:bg-secondary/40">
                          <PlayCircle className="size-12 text-primary" />
                        </span>
                      </button>
                    )}
                  </div>

                  {/* --- texto --- */}
                  <div className="flex flex-1 flex-col p-4">
                    <p className="text-display break-words text-lg leading-tight">{video.title}</p>
                    <p className="mt-1 break-words text-xs text-muted-foreground">{video.author}</p>

                    <div className="mt-auto flex flex-wrap items-center gap-4 pt-3">
                      <a
                        href={video.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-display inline-flex min-h-11 max-w-full flex-wrap items-center gap-1 break-words text-xs text-primary"
                      >
                        Abrir no YouTube <ExternalLink className="size-3" />
                      </a>
                      {isPlaying ? (
                        <button
                          type="button"
                          onClick={() => setPlaying(null)}
                          className="text-display inline-flex min-h-11 items-center rounded-md text-xs text-muted-foreground hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                          Voltar à prévia
                        </button>
                      ) : null}
                    </div>
                  </div>
                </article>
              </CarouselItem>
            );
          })}
        </CarouselContent>
      </Carousel>
    </div>
  );
}
