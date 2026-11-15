import { describe, expect, it } from "vitest";
import { contatoDoEvento, foraDoExpediente, horariosLivres, linkDaReuniao, ocupa, segundaDaSemana } from "./regras";

const t = (s: string) => Date.parse(s);

describe("agenda: regras", () => {
  it("semana começa na segunda", () => {
    expect(segundaDaSemana("2026-11-15")).toBe("2026-11-09"); // domingo
    expect(segundaDaSemana("2026-11-16")).toBe("2026-11-16");
  });
  it("livres só seg–sex 9h–19h, 60 min, sem conflito", () => {
    const l = horariosLivres("2026-11-13", "2026-11-17", [{ inicio: t("2026-11-16T10:00:00-03:00"), fim: t("2026-11-16T11:30:00-03:00") }], 0);
    const seg = l.filter((b) => b.inicio >= t("2026-11-16T00:00:00-03:00"));
    expect(l.length - seg.length).toBe(10); // sexta inteira; sábado e domingo nada
    expect(seg.length).toBe(8); // 10h e 11h ocupados
    expect(seg[0]!.inicio).toBe(t("2026-11-16T09:00:00-03:00"));
    expect(seg.at(-1)!.fim).toBe(t("2026-11-16T19:00:00-03:00"));
  });
  it("horário que já passou não é livre", () => {
    expect(horariosLivres("2026-11-16", "2026-11-17", [], t("2026-11-16T17:30:00-03:00")).length).toBe(1);
  });
  it("fora do expediente", () => {
    expect(foraDoExpediente(t("2026-11-16T08:00:00-03:00"), t("2026-11-16T09:00:00-03:00"))).toBe(true);
    expect(foraDoExpediente(t("2026-11-16T18:30:00-03:00"), t("2026-11-16T19:30:00-03:00"))).toBe(true);
    expect(foraDoExpediente(t("2026-11-14T10:00:00-03:00"), t("2026-11-14T11:00:00-03:00"))).toBe(true);
    expect(foraDoExpediente(t("2026-11-16T18:00:00-03:00"), t("2026-11-16T19:00:00-03:00"))).toBe(false);
  });
  it("recusado ou disponível não ocupa", () => {
    expect(ocupa({ transparency: "transparent" })).toBe(false);
    expect(ocupa({ attendees: [{ self: true, responseStatus: "declined" }] })).toBe(false);
    expect(ocupa({})).toBe(true);
  });
  it("lead pela marca ou pelo e-mail do convidado", () => {
    const m = new Map([["ana@x.com", "c1"]]);
    expect(contatoDoEvento({ extendedProperties: { private: { nina_contato_id: "c9" } } }, m)).toBe("c9");
    expect(contatoDoEvento({ attendees: [{ email: "Ana@X.com" }] }, m)).toBe("c1");
    expect(contatoDoEvento({ attendees: [{ email: "outro@x.com" }] }, m)).toBeNull();
  });
  it("link do Meet", () => {
    expect(linkDaReuniao({ hangoutLink: "https://meet.google.com/a" })).toBe("https://meet.google.com/a");
    expect(linkDaReuniao({ location: "Zoom https://zoom.us/j/1 sala" })).toBe("https://zoom.us/j/1");
  });
});
