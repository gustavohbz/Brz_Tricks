import { createServerFn } from "@tanstack/react-start";
import { normalizeYouTubeVideoUrl } from "@/lib/trick-videos";

/**
 * Valida no servidor e normaliza o link antes que a aplicação o aceite.
 * Nenhum domínio além do YouTube e nenhum formato além de vídeo é permitido.
 */
export const validateTrickVideoUrl = createServerFn({ method: "POST" })
  .inputValidator((input: { url?: unknown }) => {
    const url = normalizeYouTubeVideoUrl(input?.url);
    if (!url) {
      throw new Error("Informe um link válido de vídeo do YouTube.");
    }
    return { url };
  })
  .handler(({ data }) => ({ url: data.url }));
