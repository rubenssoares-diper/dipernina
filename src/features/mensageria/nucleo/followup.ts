// Regras do follow-up automático (docs/spec-followup.md). Módulo puro: sem banco e sem rede.
// - 7 tentativas; o atraso de cada uma conta da última mensagem da Nina (a anterior).
// - Só de segunda a sexta, das 8h às 19h de São Paulo (UTC-3, sem horário de verão).
// - Atrasos de 1 dia ou mais caem num horário que varia por tentativa (manhã, almoço, fim da
//   tarde), para testar períodos diferentes do dia.

export const MAX_TENTATIVAS = 7;
export const HORA_INICIO = 8;
export const HORA_FIM = 19;
/** Horários (hora local) que se alternam nas tentativas com atraso de 1 dia ou mais. */
export const HORARIOS_ROTATIVOS = [9, 12, 17] as const;

export type PassoFollowup = {
  atraso_min: number;
  texto: string;
  template_nome: string | null;
  template_status: string | null;
};

export const ATRASOS_PADRAO_MIN = [120, 360, 1440, 2880, 5760, 7200, 10080];

const FUSO_MS = -3 * 60 * 60 * 1000;
const MIN = 60_000;
const DIA_MIN = 1440;

/** Os passos gravados, sempre 7 e com valores válidos (o que faltar vem do padrão). */
export function normalizarPassos(bruto: unknown): PassoFollowup[] {
  const lista = Array.isArray(bruto) ? bruto : [];
  return ATRASOS_PADRAO_MIN.map((padrao, i) => {
    const p = (lista[i] ?? {}) as Record<string, unknown>;
    const atraso = Number(p["atraso_min"]);
    return {
      atraso_min: Number.isFinite(atraso) && atraso >= 30 ? Math.round(atraso) : padrao,
      texto: typeof p["texto"] === "string" ? p["texto"].slice(0, 1000) : "",
      template_nome: typeof p["template_nome"] === "string" ? p["template_nome"] : null,
      template_status: typeof p["template_status"] === "string" ? p["template_status"] : null,
    };
  });
}

type Local = { ano: number; mes: number; dia: number; hora: number; minuto: number; semana: number };

function local(ms: number): Local {
  const d = new Date(ms + FUSO_MS);
  return {
    ano: d.getUTCFullYear(),
    mes: d.getUTCMonth(),
    dia: d.getUTCDate(),
    hora: d.getUTCHours(),
    minuto: d.getUTCMinutes(),
    semana: d.getUTCDay(),
  };
}

function deLocal(ano: number, mes: number, dia: number, hora: number, minuto = 0): number {
  return Date.UTC(ano, mes, dia, hora, minuto) - FUSO_MS;
}

/** Leva o momento para o próximo horário permitido (seg–sex, 8h–19h de São Paulo). */
export function dentroDoHorario(ms: number): number {
  let l = local(ms);
  let alvo = ms;
  if (l.hora < HORA_INICIO) alvo = deLocal(l.ano, l.mes, l.dia, HORA_INICIO);
  else if (l.hora >= HORA_FIM) alvo = deLocal(l.ano, l.mes, l.dia + 1, HORA_INICIO);
  l = local(alvo);
  // fim de semana: segunda, no mesmo horário
  if (l.semana === 6) alvo = deLocal(l.ano, l.mes, l.dia + 2, l.hora, l.minuto);
  else if (l.semana === 0) alvo = deLocal(l.ano, l.mes, l.dia + 1, l.hora, l.minuto);
  return alvo;
}

/**
 * Quando sai a tentativa `indice` (0 = 1ª), contando de `baseMs` (a última mensagem da Nina).
 * null = não há mais tentativas.
 */
export function proximoFollowup(
  baseMs: number,
  indice: number,
  passos: PassoFollowup[] = normalizarPassos(null),
): number | null {
  if (indice < 0 || indice >= MAX_TENTATIVAS) return null;
  const atraso = passos[indice]?.atraso_min ?? ATRASOS_PADRAO_MIN[indice]!;
  let alvo = baseMs + atraso * MIN;
  if (atraso >= DIA_MIN) {
    const l = local(alvo);
    const hora = HORARIOS_ROTATIVOS[indice % HORARIOS_ROTATIVOS.length]!;
    alvo = deLocal(l.ano, l.mes, l.dia, hora);
  }
  return dentroDoHorario(alvo);
}

/** Troca {{nome}} pelo nome do lead (ou tira, sem nome). */
export function preencherTexto(texto: string, nome: string | null): string {
  const n = nome?.trim();
  return texto
    .replace(/\{\{\s*nome\s*\}\}/gi, n || "")
    .replace(/\s+([,!?.])/g, "$1")
    .replace(/^[,\s]+/, "")
    .trim();
}

/** O texto do modelo da Meta: {{nome}} vira a variável {{1}}. */
export function textoDoTemplate(texto: string): string {
  return texto.replace(/\{\{\s*nome\s*\}\}/gi, "{{1}}");
}

/** Nome do modelo na Meta para a tentativa (minúsculas, números e _). */
export function nomeDoTemplate(indice: number, versao: number): string {
  return `nina_followup_${indice + 1}_v${versao}`;
}
