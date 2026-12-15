/* =========================================================
   Recuperação de dessincronização do DOM
   ---------------------------------------------------------
   "Failed to execute 'removeChild' on 'Node'" aparece quando
   algo fora do React — uma extensão do navegador ou a
   sobreposição do editor — tira da página um elemento que o
   React ainda achava que era dele. O React não consegue
   consertar um DOM que não é mais seu: a única saída é
   recarregar a página uma vez, em vez de deixar a tela em
   branco.
   ========================================================= */

const RELOAD_KEY = "brauza:dom-desync-reload";
const DOM_DESYNC_PATTERN = /removeChild|insertBefore|replaceChild|not a child of this node/i;

export function isDomDesyncError(error: unknown): boolean {
  const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  return DOM_DESYNC_PATTERN.test(message);
}

/**
 * Recarrega a página uma única vez quando o erro é de dessincronização do DOM.
 * Retorna true quando o recarregamento foi pedido; false quando o aviso na
 * tela deve continuar no lugar (outro erro, ou já recarregamos antes).
 */
export function reloadOnceForDomDesync(error: unknown): boolean {
  if (!isDomDesyncError(error)) return false;

  try {
    if (window.sessionStorage.getItem(RELOAD_KEY)) return false;
    window.sessionStorage.setItem(RELOAD_KEY, "1");
  } catch {
    /* Storage bloqueado (modo anônimo, por exemplo): mostra o aviso em vez de recarregar em loop. */
    return false;
  }

  window.location.reload();
  return true;
}

/** Libera um novo recarregamento automático depois de a página ficar saudável. */
export function clearDomDesyncReloadFlag(): void {
  try {
    window.sessionStorage.removeItem(RELOAD_KEY);
  } catch {
    /* Storage bloqueado: nada a fazer. */
  }
}
