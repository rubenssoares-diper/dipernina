// Aviso à equipe quando a Nina passa um lead para humano. Puro: texto do modelo da Meta e
// os parâmetros (uma linha cada, como a Meta exige).
export const NOME_TEMPLATE_AVISO = "nina_aviso_equipe_v1";

export const TEXTO_TEMPLATE_AVISO =
  "🔔 *A Nina passou um lead para você*\n\n" +
  "👤 *Lead:* {{1}}\n" +
  "📲 *Chamar no WhatsApp:* {{2}}\n\n" +
  "🎯 *O que ele quer:* {{3}}\n" +
  "🤝 *O que foi combinado:* {{4}}\n" +
  "👉 *Próximo passo:* {{5}}\n\n" +
  "Toque no link para abrir a conversa com o lead.";

export const EXEMPLO_AVISO = [
  "Ana Souza · Empresa X",
  "https://wa.me/5511999999999",
  "Quer automatizar o atendimento da loja",
  "Reunião sugerida para terça às 10h",
  "Confirmar o horário e enviar a proposta",
];

export type ResumoAviso = { quer: string; combinado: string; proximo: string };

/** Uma linha, sem quebras, tabs nem 4+ espaços seguidos (regras da Meta), até `max` caracteres. */
export function linha(v: string | null | undefined, max = 200): string {
  const t = (v ?? "").replace(/[\r\n\t]+/g, " ").replace(/ {2,}/g, " ").trim();
  if (!t) return "—";
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}

export function linkWhatsApp(telefone: string | null | undefined): string {
  const d = (telefone ?? "").replace(/\D/g, "");
  return d ? `https://wa.me/${d}` : "—";
}

/** Só dígitos com DDI; aceita "+55 11 9...". null se não parecer telefone. */
export function normalizarTelefone(v: string): string | null {
  const d = v.replace(/\D/g, "");
  return d.length >= 10 && d.length <= 15 ? d : null;
}

export function parametrosAviso(p: {
  nome: string | null;
  empresa?: string | null;
  telefone: string | null;
  resumo: ResumoAviso;
}): string[] {
  const nome = [p.nome?.trim() || "Lead sem nome", p.empresa?.trim()].filter(Boolean).join(" · ");
  return [
    linha(nome, 80),
    linkWhatsApp(p.telefone),
    linha(p.resumo.quer),
    linha(p.resumo.combinado),
    linha(p.resumo.proximo),
  ];
}

/** Lê a resposta da IA no formato QUER:/COMBINADO:/PROXIMO:. Campo faltando vira "—". */
export function lerResumo(texto: string): ResumoAviso {
  const pegar = (rotulo: string) => {
    const m = texto.match(new RegExp(`${rotulo}\\s*:\\s*(.+)`, "i"));
    return m?.[1]?.trim() ?? "";
  };
  return { quer: pegar("QUER"), combinado: pegar("COMBINADO"), proximo: pegar("PR[OÓ]XIMO") };
}
