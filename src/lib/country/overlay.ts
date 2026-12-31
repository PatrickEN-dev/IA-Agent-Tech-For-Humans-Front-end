import type { Messages } from "next-intl";
import type { UsMessages } from "./messages";

type Tree = { [key: string]: string | Tree };

function over(common: Tree, changes: Tree): Tree {
  const merged = { ...common };
  for (const [key, value] of Object.entries(changes)) {
    const below = common[key];
    merged[key] = typeof value === "string" || typeof below !== "object" ? value : over(below, value);
  }
  return merged;
}

/** O catálogo comum com os textos americanos no lugar dos que mudam. */
export function overlay(common: Messages, changes: UsMessages): Messages {
  return over(common as Tree, changes as Tree) as Messages;
}
