import { isSceneId, type SceneId } from "@/lib/scenarios";

const PARAM = "scene";

/** O roteiro pedido no endereço, como em /en?scene=denial. */
export function sceneFromUrl(): SceneId | null {
  const id = new URLSearchParams(window.location.search).get(PARAM);
  return isSceneId(id) ? id : null;
}

/** O endereço que abre um roteiro, sem o idioma, que é o Link que põe. */
export function scenePath(id: SceneId): string {
  return `/?${PARAM}=${id}`;
}

/** Tira o roteiro do endereço, sem recarregar nem criar um passo no histórico. */
export function clearSceneFromUrl(): void {
  const url = new URL(window.location.href);
  if (!url.searchParams.has(PARAM)) return;
  url.searchParams.delete(PARAM);
  window.history.replaceState(null, "", url.pathname + url.search + url.hash);
}
