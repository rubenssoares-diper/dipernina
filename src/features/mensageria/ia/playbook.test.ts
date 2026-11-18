import { describe, expect, it } from "vitest";
import { blocoPlaybook, lerRegrasPlaybook } from "./playbook";
import { montarInstrucoes } from "./instrucoes";

describe("playbook", () => {
  it("sem texto não entra nas instruções", () => {
    expect(blocoPlaybook("  ", {})).toBe("");
  });
  it("usa as regras gravadas", () => {
    const b = blocoPlaybook("roteiro X", { max_perguntas: 3, confirmacoes: 0, nao_repetir: true });
    expect(b).toContain("No máximo 3 perguntas");
    expect(b).toContain("avance direto");
    expect(b).toContain("Nunca repita");
    expect(b).toContain("roteiro X");
  });
  it("limita valores fora da faixa", () => {
    expect(lerRegrasPlaybook({ max_perguntas: 50, confirmacoes: -2 })).toEqual({ maxPerguntas: 10, confirmacoes: 0, naoRepetir: true });
  });
  it("entra nas instruções da Nina", () => {
    const c = { empresa_oferta: "", cliente_ideal: "", preco: "", diferenciais: "", objecoes: "", quando_passar_humano: "", tom_voz: "", horario: "", itens: [], playbook: "abrir, qualificar", playbook_regras: {} };
    expect(montarInstrucoes({ contexto: c, etapasPermitidas: [] })).toContain("<playbook>\nabrir, qualificar\n</playbook>");
  });
});
