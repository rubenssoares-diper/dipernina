import { describe, expect, it } from "vitest";

import { dentroDoHorario, normalizarPassos, preencherTexto, proximoFollowup, textoDoTemplate } from "./followup";

// horário de São Paulo (UTC-3) em ms
const sp = (iso: string) => Date.parse(`${iso}-03:00`);

describe("follow-up", () => {
  it("1ª tentativa 2h depois da última mensagem da Nina", () => {
    // quarta 10:00 → 12:00
    expect(proximoFollowup(sp("2026-11-11T10:00:00"), 0)).toBe(sp("2026-11-11T12:00:00"));
  });

  it("2ª tentativa 6h depois; passando das 19h vai para 8h do dia seguinte", () => {
    // quarta 14:00 + 6h = 20:00 → quinta 08:00
    expect(proximoFollowup(sp("2026-11-11T14:00:00"), 1)).toBe(sp("2026-11-12T08:00:00"));
  });

  it("antes das 8h espera até 8h", () => {
    expect(dentroDoHorario(sp("2026-11-11T06:30:00"))).toBe(sp("2026-11-11T08:00:00"));
  });

  it("sábado e domingo vão para segunda, no mesmo horário", () => {
    expect(dentroDoHorario(sp("2026-11-14T10:00:00"))).toBe(sp("2026-11-16T10:00:00"));
    expect(dentroDoHorario(sp("2026-11-15T10:00:00"))).toBe(sp("2026-11-16T10:00:00"));
    // sexta 19:30 → segunda 8h
    expect(dentroDoHorario(sp("2026-11-13T19:30:00"))).toBe(sp("2026-11-16T08:00:00"));
  });

  it("atrasos de 1, 2, 4, 5 e 7 dias com horários que variam no dia", () => {
    const base = sp("2026-11-09T10:00:00"); // segunda
    expect(proximoFollowup(base, 2)).toBe(sp("2026-11-10T17:00:00")); // +1 dia, fim da tarde
    expect(proximoFollowup(base, 3)).toBe(sp("2026-11-11T09:00:00")); // +2 dias, manhã
    expect(proximoFollowup(base, 4)).toBe(sp("2026-11-13T12:00:00")); // +4 dias, almoço
    expect(proximoFollowup(base, 5)).toBe(sp("2026-11-16T17:00:00")); // +5 dias cai no sábado → segunda, fim da tarde
    expect(proximoFollowup(base, 6)).toBe(sp("2026-11-16T09:00:00")); // +7 dias, manhã
  });

  it("não há 8ª tentativa", () => {
    expect(proximoFollowup(sp("2026-11-11T10:00:00"), 7)).toBeNull();
  });

  it("os intervalos padrão são 2h, 6h, 1, 2, 4, 5 e 7 dias", () => {
    expect(normalizarPassos(null).map((p) => p.atraso_min)).toEqual([
      120, 360, 1440, 2880, 5760, 7200, 10080,
    ]);
  });

  it("troca {{nome}} pelo nome e vira {{1}} no modelo da Meta", () => {
    expect(preencherTexto("Oi {{nome}}, tudo bem?", "Ana")).toBe("Oi Ana, tudo bem?");
    expect(preencherTexto("Oi {{nome}}, tudo bem?", null)).toBe("Oi, tudo bem?");
    expect(textoDoTemplate("Oi {{nome}}!")).toBe("Oi {{1}}!");
  });
});
