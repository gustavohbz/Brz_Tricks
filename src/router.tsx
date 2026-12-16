import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

// Recupera sessões abertas com chunks de um deploy anterior.
// O Vite dispara este evento quando um import dinâmico não pode ser carregado.
if (typeof window !== "undefined") {
  const CHUNK_RELOAD_KEY = "brz:stale-chunk-reload";

  window.addEventListener("vite:preloadError", (event) => {
    event.preventDefault();

    try {
      if (window.sessionStorage.getItem(CHUNK_RELOAD_KEY)) return;
      window.sessionStorage.setItem(CHUNK_RELOAD_KEY, "1");
    } catch {
      // Se o storage estiver indisponível, evita um reload automático sem limite.
      return;
    }

    window.location.reload();
  });

  // Depois que a nova versão carregou, permite uma recuperação futura.
  window.addEventListener("load", () => {
    window.setTimeout(() => {
      try {
        window.sessionStorage.removeItem(CHUNK_RELOAD_KEY);
      } catch {
        // Storage indisponível: nenhuma ação necessária.
      }
    }, 5000);
  }, { once: true });
}

export const getRouter = () => {
  const queryClient = new QueryClient();

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
  });

  return router;
};
