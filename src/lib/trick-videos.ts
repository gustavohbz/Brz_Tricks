/* =========================================================
   LINKS DE VÍDEO DAS MANOBRAS
   ---------------------------------------------------------
   Os links personalizados ficam no localStorage do navegador.
   Apenas URLs válidas de vídeos do YouTube são aceitas.
   ========================================================= */
import { useCallback, useEffect, useState } from "react";

const STORAGE_KEY = "trick-videos";

export type VideoMap = Record<string, string>;

const YOUTUBE_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "youtu.be",
  "www.youtu.be",
  "youtube-nocookie.com",
  "www.youtube-nocookie.com",
]);

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

/** Retorna o ID apenas para URLs HTTPS de vídeo nos domínios oficiais do YouTube. */
export function youtubeId(value: unknown): string | null {
  if (typeof value !== "string" || !value || value.length > 500) return null;

  try {
    const url = new URL(value);
    if (
      url.protocol !== "https:" ||
      !YOUTUBE_HOSTS.has(url.hostname.toLowerCase()) ||
      url.username ||
      url.password ||
      url.port
    ) {
      return null;
    }

    const host = url.hostname.toLowerCase();
    let id: string | null = null;

    if (host === "youtu.be" || host === "www.youtu.be") {
      id = url.pathname.split("/").filter(Boolean)[0] ?? null;
    } else if (url.pathname === "/watch") {
      id = url.searchParams.get("v");
    } else {
      const match = url.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)\/?$/);
      id = match?.[1] ?? null;
    }

    return id && VIDEO_ID.test(id) ? id : null;
  } catch {
    return null;
  }
}

/** Canonicaliza uma URL válida para o formato oficial de compartilhamento do YouTube. */
export function normalizeYouTubeVideoUrl(value: unknown): string | null {
  const id = youtubeId(value);
  return id ? `https://www.youtube.com/watch?v=${id}` : null;
}

/** Validação compartilhada na interface e no servidor. */
export function isValidVideoUrl(value: unknown): value is string {
  return normalizeYouTubeVideoUrl(value) !== null;
}

/** Converte o link para embed seguro; devolve null para qualquer valor inválido. */
export function youtubeEmbed(value: unknown): string | null {
  const id = youtubeId(value);
  return id ? `https://www.youtube.com/embed/${id}` : null;
}

/** URL da capa do vídeo, derivada de um ID validado. */
export function youtubeThumb(value: unknown): string | null {
  const id = youtubeId(value);
  return id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : null;
}

function sanitizeVideoMap(value: unknown): VideoMap {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};

  const safe: VideoMap = Object.create(null) as VideoMap;
  for (const [name, url] of Object.entries(value)) {
    if (name.length > 120 || typeof url !== "string") continue;
    const canonicalUrl = normalizeYouTubeVideoUrl(url);
    if (canonicalUrl) safe[name] = canonicalUrl;
  }
  return safe;
}

/** Hook: lê e salva links personalizados, removendo valores antigos ou adulterados. */
export function useTrickVideos() {
  const [videos, setVideos] = useState<VideoMap>({});

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const safe = sanitizeVideoMap(JSON.parse(raw));
        setVideos(safe);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(safe));
      }
    } catch {
      /* dados inválidos ou storage indisponível: ignora */
    }
  }, []);

  const persist = useCallback((value: unknown) => {
    const safe = sanitizeVideoMap(value);
    setVideos(safe);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(safe));
    } catch {
      /* storage indisponível */
    }
  }, []);

  const setVideo = useCallback((name: string, value: string) => {
    if (!name || name.length > 120) return;
    const url = normalizeYouTubeVideoUrl(value);
    if (!url) return;

    setVideos((prev) => {
      const next = { ...prev, [name]: url };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        /* storage indisponível */
      }
      return next;
    });
  }, []);

  const removeVideo = useCallback((name: string) => {
    setVideos((prev) => {
      const next = { ...prev };
      delete next[name];
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        /* storage indisponível */
      }
      return next;
    });
  }, []);

  return { videos, setVideo, removeVideo, persist };
}
