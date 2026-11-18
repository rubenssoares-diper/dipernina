// O Playbook de atendimento (aba Contexto): o roteiro de condução e 3 regras fixas. Puro.
// Guardado em contexto_versoes.playbook (texto) e .playbook_regras (jsonb), versionado com o Contexto.

export const LIMITE_PLAYBOOK = 12000;

export interface RegrasPlaybook {
  /** Máximo de perguntas de qualificação antes de propor o próximo passo (1–10). */
  maxPerguntas: number;
  /** Confirmações (resumos do que entendeu) antes de propor reunião ou passar para humano (0–3). */
  confirmacoes: number;
  /** Nunca repetir pergunta já respondida. */
  naoRepetir: boolean;
}

export const REGRAS_PADRAO: RegrasPlaybook = { maxPerguntas: 4, confirmacoes: 1, naoRepetir: true };

function inteiro(v: unknown, min: number, max: number, padrao: number): number {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
  if (!Number.isFinite(n)) return padrao;
  return Math.min(max, Math.max(min, Math.round(n)));
}

export function lerRegrasPlaybook(json: unknown): RegrasPlaybook {
  const o = json && typeof json === "object" && !Array.isArray(json) ? (json as Record<string, unknown>) : {};
  return {
    maxPerguntas: inteiro(o["max_perguntas"], 1, 10, REGRAS_PADRAO.maxPerguntas),
    confirmacoes: inteiro(o["confirmacoes"], 0, 3, REGRAS_PADRAO.confirmacoes),
    naoRepetir: typeof o["nao_repetir"] === "boolean" ? o["nao_repetir"] : REGRAS_PADRAO.naoRepetir,
  };
}

export function regrasParaBanco(r: RegrasPlaybook): { max_perguntas: number; confirmacoes: number; nao_repetir: boolean } {
  return { max_perguntas: r.maxPerguntas, confirmacoes: r.confirmacoes, nao_repetir: r.naoRepetir };
}

export const MODELO_PLAYBOOK = `1. Abertura
- Cumprimente pelo nome, se souber, e se apresente em uma frase.
- Pergunte o que levou o lead a entrar em contato.

2. Descoberta (SPIN Selling)
- Situação: entenda o cenário atual do lead (empresa, como faz hoje).
- Problema: descubra a dor ou dificuldade principal.
- Implicação: explore o impacto desse problema (tempo, dinheiro, oportunidades perdidas).
- Necessidade de solução: leve o lead a dizer o valor de resolver ("o que mudaria se...?").
- Mostre que entendeu antes de seguir.

3. Qualificação (BANT)
- Budget: há verba ou faixa de investimento prevista?
- Authority: quem decide ou participa da decisão?
- Need: a necessidade combina com o que vendemos e com o cliente ideal?
- Timing: qual o prazo ou urgência para resolver?
- Uma pergunta por vez, de forma natural; pule o que o lead já contou na descoberta.

4. Proposta de reunião
- Quando o lead combinar com o cliente ideal, proponha uma conversa com a equipe e consulte a agenda.

5. Passagem
- Resuma o que foi combinado e avise que alguém da equipe vai continuar.`;

/** O bloco das instruções da Nina. Vazio quando não há playbook. */
export function blocoPlaybook(texto: unknown, regras: unknown): string {
  const t = typeof texto === "string" ? texto.trim() : "";
  if (!t) return "";
  const r = lerRegrasPlaybook(regras);
  const linhas = [
    "# Playbook de atendimento",
    "Este é o processo que você segue para conduzir a conversa: a ordem das etapas, as perguntas e quando avançar. " +
      "Siga-o como regra principal de condução, mas adapte as palavras a cada lead, de forma natural e humana, " +
      "usando o que já sabe da conversa. Tom de voz e 'Quando passar para humano' do Contexto continuam valendo.",
    "Regras fixas:",
    `- No máximo ${r.maxPerguntas} ${r.maxPerguntas === 1 ? "pergunta" : "perguntas"} de qualificação no total; depois, avance para o próximo passo do playbook.`,
    r.confirmacoes === 0
      ? "- Não faça confirmações/resumos antes de propor reunião ou passar para humano: avance direto."
      : `- Faça ${r.confirmacoes === 1 ? "1 confirmação" : `${r.confirmacoes} confirmações`} (resumo curto do que entendeu) antes de propor reunião ou passar para humano, nunca mais que isso.`,
  ];
  if (r.naoRepetir) linhas.push("- Nunca repita uma pergunta que o lead já respondeu, nem com outras palavras.");
  linhas.push(`<playbook>\n${t}\n</playbook>`);
  return linhas.join("\n");
}
