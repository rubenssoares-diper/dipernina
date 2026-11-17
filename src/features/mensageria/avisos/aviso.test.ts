import { describe, expect, it } from "vitest";
import { lerResumo, linkWhatsApp, normalizarTelefone, parametrosAviso } from "./aviso";

describe("aviso à equipe", () => {
  it("normaliza o número da equipe", () => {
    expect(normalizarTelefone("+55 11 97097-6730")).toBe("5511970976730");
    expect(normalizarTelefone("123")).toBeNull();
  });
  it("link clicável do lead", () => {
    expect(linkWhatsApp("+55 (11) 99999-0000")).toBe("https://wa.me/5511999990000");
  });
  it("5 parâmetros, sem quebra de linha", () => {
    const p = parametrosAviso({
      nome: "Ana",
      empresa: "Loja",
      telefone: "5511999990000",
      resumo: { quer: "a\nb", combinado: "", proximo: "ligar" },
    });
    expect(p).toEqual(["Ana · Loja", "https://wa.me/5511999990000", "a b", "—", "ligar"]);
  });
  it("lê o resumo da IA", () => {
    expect(lerResumo("QUER: site\nCOMBINADO: nada\nPRÓXIMO: ligar")).toEqual({
      quer: "site",
      combinado: "nada",
      proximo: "ligar",
    });
  });
});
