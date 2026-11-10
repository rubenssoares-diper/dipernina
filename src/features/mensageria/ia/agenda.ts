import { addDays, format, isValid, parseISO } from "date-fns";
import { z } from "zod";

export const FUSO_AGENDA = "America/Sao_Paulo";
export const DURACAO_REUNIAO_MS = 60 * 60 * 1000;
export const ANTECEDENCIA_MS = 3 * 60 * 60 * 1000;
export const HORIZONTE_MS = 5 * 24 * 60 * 60 * 1000;
const GRADE_MS = 30 * 60 * 1000;

export type Ocupacao = { start: string; end: string };
export type HorarioLivre = {
  inicio: string;
  fim: string;
  data: string;
  periodo: "manha" | "tarde";
};
export type EntradaAgenda = { data_minima?: string | undefined };
export type ResultadoAgenda =
  | { ok: true; horarios: HorarioLivre[]; fuso: string; reservado: false; consultado_em: string }
  | { erro: string; orientacao: string; status?: number };

export function dataLocal(momento: number): string {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: FUSO_AGENDA,
    year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(momento);
  const valor = (tipo: Intl.DateTimeFormatPartTypes) => partes.find((p) => p.type === tipo)?.value;
  return `${valor("year")}-${valor("month")}-${valor("day")}`;
}

export function dataValida(data: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return false;
  const parsed = parseISO(data);
  return isValid(parsed) && format(parsed, "yyyy-MM-dd") === data;
}

export function proximoDia(data: string): string {
  return format(addDays(parseISO(data), 1), "yyyy-MM-dd");
}

export function selecionarHorarios(p: {
  agora: number;
  ocupados: Ocupacao[];
  dataMinima?: string | undefined;
}): HorarioLivre[] {
  if (!Number.isFinite(p.agora) || (p.dataMinima !== undefined && !dataValida(p.dataMinima))) {
    throw new Error("entrada_agenda_invalida");
  }
  const intervalos = p.ocupados.map((o) => {
    const timestamp = z.string().datetime({ offset: true });
    if (!timestamp.safeParse(o.start).success || !timestamp.safeParse(o.end).success ||
        !dataValida(o.start.slice(0, 10)) || !dataValida(o.end.slice(0, 10))) {
      throw new Error("ocupacao_agenda_invalida");
    }
    const start = Date.parse(o.start);
    const end = Date.parse(o.end);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
      throw new Error("ocupacao_agenda_invalida");
    }
    return { start, end };
  });
  const minimo = p.agora + ANTECEDENCIA_MS;
  const limite = p.agora + HORIZONTE_MS;
  const hoje = dataLocal(p.agora);
  let dia = p.dataMinima && p.dataMinima > hoje ? p.dataMinima : hoje;
  const ultimoDia = dataLocal(limite);
  for (; dia <= ultimoDia; dia = proximoDia(dia)) {
    // Brasília has used UTC-03:00 without daylight-saving changes since 2019.
    const abertura = Date.parse(`${dia}T09:00:00-03:00`);
    const fechamento = Date.parse(`${dia}T19:00:00-03:00`);
    const semana = new Date(`${dia}T12:00:00-03:00`).getUTCDay();
    if (semana === 0 || semana === 6) continue;
    const livres: HorarioLivre[] = [];
    const primeiro = abertura + Math.max(0, Math.ceil((minimo - abertura) / GRADE_MS)) * GRADE_MS;
    for (let inicio = primeiro; inicio + DURACAO_REUNIAO_MS <= Math.min(fechamento, limite); inicio += GRADE_MS) {
      const fim = inicio + DURACAO_REUNIAO_MS;
      if (intervalos.some((o) => inicio < o.end && fim > o.start)) continue;
      const minutos = 9 * 60 + (inicio - abertura) / 60000;
      if (minutos < 12 * 60 && minutos + 60 > 12 * 60) continue;
      const hora = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}:00`;
      livres.push({
        inicio: `${dia}T${hora(minutos)}-03:00`,
        fim: `${dia}T${hora(minutos + 60)}-03:00`,
        data: dia,
        periodo: minutos + 60 <= 12 * 60 ? "manha" : "tarde",
      });
    }
    if (!livres.length) continue;
    const manha = livres.find((h) => h.periodo === "manha");
    const tarde = livres.find((h) => h.periodo === "tarde" && h.inicio.slice(11, 16) >= "12:00");
    if (manha && tarde) return [manha, tarde];
    const primeiroLivre = livres[0];
    if (!primeiroLivre) return [];
    const segundo = livres.find((h) => Date.parse(h.inicio) >= Date.parse(primeiroLivre.fim));
    return segundo ? [primeiroLivre, segundo] : [primeiroLivre];
  }
  return [];
}