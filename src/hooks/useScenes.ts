"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useLocale } from "next-intl";
import { store } from "@/hooks/useChat";
import { isAtTheDoor } from "@/lib/conversation/selectors";
import type { ConversationState } from "@/lib/conversation/store";
import type { SceneId } from "@/lib/scenarios";
import { NO_SCENE, progressOf, SceneRunner } from "@/lib/scenes/runner";
import { clearSceneFromUrl, sceneFromUrl } from "@/lib/scenes/url";

const runner = new SceneRunner(store);

/** Liga os roteiros da tela inicial à conversa e ao endereço da página. */
export function useScenes(chat: ConversationState) {
  const locale = useLocale();
  const scene = useSyncExternalStore(runner.subscribe, runner.getState, () => NO_SCENE);
  const atTheDoor = isAtTheDoor(chat);

  useEffect(() => {
    runner.setLocale(locale);
    // Lido aqui, e não com useSearchParams: aquele hook tiraria a tela inicial do HTML pronto.
    const requested = sceneFromUrl();
    if (requested) runner.choose(requested, locale);
  }, [locale]);

  // Qualquer conversa apaga o pedido do endereço, e não só a do roteiro: com ele lá, a recarga
  // entraria de novo como o cliente do roteiro, por cima de quem o visitante já era.
  useEffect(() => {
    if (!atTheDoor) clearSceneFromUrl();
  }, [atTheDoor]);

  return {
    queued: scene.queued,
    progress: progressOf(scene, chat),
    choose: (id: SceneId) => runner.choose(id, locale),
    sendStep: () => runner.sendStep(locale),
    leave: () => runner.leave(),
  };
}
