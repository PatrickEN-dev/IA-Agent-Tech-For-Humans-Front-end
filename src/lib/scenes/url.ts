import { isSceneId, type SceneId } from "@/lib/scenarios";

const PARAM = "scene";

/** O roteiro pedido no endereço, como em /en?scene=denial. */
export function sceneFromUrl(): SceneId | null {
  const id = new URLSearchParams(window.location.search).get(PARAM);
  return isSceneId(id) ? id : null;
}

/** Depois de começar, recarregar a página deve continuar a conversa, e não repetir o roteiro. */
export function clearSceneFromUrl(): void {
  const url = new URL(window.location.href);
  if (!url.searchParams.has(PARAM)) return;
  url.searchParams.delete(PARAM);
  window.history.replaceState(null, "", url.pathname + url.search + url.hash);
}
