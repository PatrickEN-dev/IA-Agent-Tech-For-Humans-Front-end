import { describe, expect, it } from "vitest";
import { LOCALES } from "@/test/render";
import { pageMetadata } from "./metadata";

describe.each(LOCALES)("metadados de uma página (%s)", (locale) => {
  it("fora da inicial, o link compartilhado também leva a imagem do idioma", () => {
    const prefix = locale === "en" ? "/en" : "/pt";
    const page = { locale, path: "/review", title: "t", description: "d" };
    const { openGraph, twitter, alternates } = pageMetadata(page);

    const url = `${prefix}/opengraph-image`;
    expect(openGraph).toMatchObject({ url: `${prefix}/review`, images: [{ url }] });
    expect(twitter).toMatchObject({ card: "summary_large_image", images: [{ url }] });
    expect(alternates?.canonical).toBe(`${prefix}/review`);
  });
});
