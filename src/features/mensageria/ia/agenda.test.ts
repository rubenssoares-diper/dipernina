import { describe, expect, it } from "vitest";
import { selecionarHorarios, dataLocal, dataValida, proximoDia } from "./agenda";

const agora = Date.parse("2026-11-10T06:00:00-03:00");
const consultar = (ocupados: { start: string; end: string }[] = [], dataMinima?: string, momento = agora) =>
  selecionarHorarios({ agora: momento, ocupados, dataMinima });
const ocupado = (start: string, end: string) => ({ start, end });

describe("regras de disponibilidade", () => {
  it("cada reunião dura exatamente 60 minutos", () => {
    for (const h of consultar()) expect(Date.parse(h.fim) - Date.parse(h.inicio)).toBe(3600000);
  });
  it("prefere duas opções, uma de manhã e uma de tarde", () => {
    expect(consultar().map((h) => h.inicio)).toEqual(["2026-11-10T09:00:00-03:00", "2026-11-10T12:00:00-03:00"]);
    expect(consultar().map((h) => h.periodo)).toEqual(["manha", "tarde"]);
  });
  it("só segunda a sexta: sexta depois do fechamento não oferece o fim de semana", () => {
    expect(consultar([], undefined, Date.parse("2026-11-13T18:00:00-03:00"))[0]?.data).toBe("2026-11-16");
  });
  it("reuniões começam às 9h ou depois e terminam até 19h", () => {
    const resultado = consultar([ocupado("2026-11-10T09:00:00-03:00", "2026-11-10T18:00:00-03:00")]);
    expect(resultado).toHaveLength(1);
    expect(resultado[0]).toMatchObject({ inicio: "2026-11-10T18:00:00-03:00", fim: "2026-11-10T19:00:00-03:00" });
    expect(consultar()[0]?.inicio.slice(11, 16)).toBe("09:00");
  });
  it("exige ao menos três horas, inclusive o limite exato", () => {
    const momento = Date.parse("2026-11-10T08:00:00-03:00");
    expect(consultar([], undefined, momento)[0]?.inicio).toBe("2026-11-10T11:00:00-03:00");
    expect(consultar([], undefined, momento + 1)[0]?.inicio).toBe("2026-11-10T12:00:00-03:00");
  });
  it("não estende o horizonte de cinco dias para atender uma data pedida", () => {
    expect(consultar([], "2026-11-16")).toEqual([]);
    expect(consultar([ocupado("2026-11-10T00:00:00-03:00", "2026-11-15T23:59:00-03:00")])).toEqual([]);
  });
  it("a reunião inteira cabe no limite de cinco dias", () => {
    const resultado = consultar([], "2026-11-13", Date.parse("2026-11-08T09:30:00-03:00"));
    expect(resultado).toEqual([]);
  });
  it("sem manhã, sugere só horários disponíveis à tarde", () => {
    expect(consultar([ocupado("2026-11-10T09:00:00-03:00", "2026-11-10T13:00:00-03:00")]).map((h) => h.inicio))
      .toEqual(["2026-11-10T13:00:00-03:00", "2026-11-10T14:00:00-03:00"]);
  });
  it("recusa do lead busca o próximo dia, sem repetir o anterior", () => {
    expect(consultar([], proximoDia("2026-11-10"))[0]?.data).toBe("2026-11-11");
  });
  it("bloqueia qualquer sobreposição, mas permite começar exatamente no fim do compromisso", () => {
    expect(consultar([ocupado("2026-11-10T09:30:00-03:00", "2026-11-10T10:00:00-03:00")])[0]?.inicio)
      .toBe("2026-11-10T10:00:00-03:00");
  });
  it("respeita dia inteiro ocupado retornado pelo free/busy e a virada local de dia", () => {
    expect(consultar([ocupado("2026-11-10T00:00:00-03:00", "2026-11-11T00:00:00-03:00")])[0]?.data).toBe("2026-11-11");
    expect(dataLocal(Date.parse("2026-11-11T01:00:00Z"))).toBe("2026-11-10");
  });
  it("confere mais de mil intervalos sem truncar", () => {
    const intervalos = Array.from({ length: 1001 }, () => ocupado("2026-11-09T09:00:00-03:00", "2026-11-09T10:00:00-03:00"));
    intervalos.push(ocupado("2026-11-10T09:00:00-03:00", "2026-11-10T19:00:00-03:00"));
    expect(consultar(intervalos)[0]?.data).toBe("2026-11-11");
  });
  it("não considera livre uma agenda com ocupação inválida", () => {
    expect(() => consultar([ocupado("invalido", "2026-11-10T19:00:00-03:00")])).toThrow("ocupacao_agenda_invalida");
    expect(dataValida("2026-02-30")).toBe(false);
  });
  it("valida data fornecida vazia e datas impossíveis ou sem fuso em ocupações", () => {
    expect(() => consultar([], "")).toThrow("entrada_agenda_invalida");
    expect(() => consultar([ocupado("2026-02-30T09:00:00-03:00", "2026-03-02T10:00:00-03:00")])).toThrow("ocupacao_agenda_invalida");
    expect(() => consultar([ocupado("2026-11-10T09:00:00", "2026-11-10T10:00:00")])).toThrow("ocupacao_agenda_invalida");
  });
  it("não chama de tarde uma reunião que começa antes de 12h", () => {
    expect(consultar([], undefined, Date.parse("2026-11-10T08:01:00-03:00"))[0]?.inicio).toBe("2026-11-10T12:00:00-03:00");
  });
});