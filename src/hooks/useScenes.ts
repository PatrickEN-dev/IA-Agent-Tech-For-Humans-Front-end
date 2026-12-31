"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useLocale } from "next-intl";
import { setBehindTheScenes } from "@/components/trace/behindTheScenes";
import { store } from "@/hooks/useChat";
import { isAtTheDoor } from "@/lib/conversation/selectors";
import type { ConversationState } from "@/lib/conversation/state";
import type { SceneId } from "@/lib/scenarios";
import {
  NO_SCENE,
  parseSavedScene,
  progressOf,
  SceneRunner,
  type SceneStorage,
} from "@/lib/scenes/runner";
import { clearSceneFromUrl, sceneFromUrl } from "@/lib/scenes/url";
import type { Locale } from "@/types/api";

const SCENE_KEY = "chat_scene";

const sceneStorage: SceneStorage = {
  get() {
    try {
      return parseSavedScene(sessionStorage.getItem(SCENE_KEY));
    } catch {
      return null;
    }
  },
  set(scene) {
    try {
      if (scene) sessionStorage.setItem(SCENE_KEY, JSON.stringify(scene));
      else sessionStorage.removeItem(SCENE_KEY);
    } catch {
      // Sem armazenamento a recarga mantém a conversa e fecha o roteiro.
    }
  },
};

const runner = new SceneRunner(store, sceneStorage);

function choose(id: SceneId, locale: Locale): void {
  // Este roteiro é sobre a linha de bastidores: quem não a ligou não veria nada nele.
  if (id === "cost") setBehindTheScenes(true);
  runner.choose(id, locale);
}

/** Liga os roteiros da tela inicial à conversa e ao endereço da página. */
export function useScenes(chat: ConversationState) {
  const locale = useLocale();
  const scene = useSyncExternalStore(runner.subscribe, runner.getState, () => NO_SCENE);
  const atTheDoor = isAtTheDoor(chat);

  useEffect(() => {
    runner.setLocale(locale);
    // Lido aqui, e não com useSearchParams: aquele hook tiraria a tela inicial do HTML pronto.
    const requested = sceneFromUrl();
    if (requested) choose(requested, locale);
  }, [locale]);

  // Qualquer conversa apaga o pedido do endereço, e não só a do roteiro: com ele lá, a recarga
  // entraria de novo como o cliente do roteiro, por cima de quem o visitante já era.
  useEffect(() => {
    if (!atTheDoor) clearSceneFromUrl();
  }, [atTheDoor]);

  return {
    queued: scene.queued,
    progress: progressOf(scene, chat),
    choose: (id: SceneId) => choose(id, locale),
    sendStep: () => runner.sendStep(locale),
    sendOwn: (text: string) => runner.sendOwn(text, locale),
    leave: () => runner.leave(),
  };
}
