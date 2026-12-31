import { describe, expect, it } from "vitest";
import { exportFor } from "./export";

const interview = { monthly_income: 2350, dependents: null, alerts: [] };
const american = {
  exported_at: "2026-12-30T12:00:00Z",
  profile: { country: "US", cpf: "AG-****-7427", postal_code: null, email: null, state: "OR" },
  interviews: [interview],
};

describe("o arquivo com os dados do cliente", () => {
  it("de um americano fala do ID dele, e não de CPF, CEP ou dependentes", () => {
    const file = exportFor(american);
    expect(file).toEqual({
      exported_at: "2026-12-30T12:00:00Z",
      profile: { country: "US", customer_id: "AG-****-7427", email: null, state: "OR" },
      interviews: [{ monthly_income: 2350, alerts: [] }],
    });
    expect(Object.keys((file as typeof american).profile)[1]).toBe("customer_id");
  });

  it("de um brasileiro, ou de um back-end sem países, sai como o servidor mandou", () => {
    const brazilian = { ...american, profile: { ...american.profile, country: "BR" } };
    expect(exportFor(brazilian)).toBe(brazilian);
    const old = { profile: { cpf: "***.982.247-**" } };
    expect(exportFor(old)).toBe(old);
    expect(exportFor(null)).toBeNull();
  });
});
