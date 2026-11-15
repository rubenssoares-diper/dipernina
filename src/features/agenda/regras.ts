// Regras puras da aba Agenda (docs/spec-aba-agenda.md). Horário de Brasília fixo (UTC-3, sem
// horário de verão desde 2019). Nada aqui chama o Google nem o banco.

export const FUSO = "America/Sao_Paulo";
export const OFFSET = "-03:00";
const OFFSET_MS = 3 * 60 * 60 * 1000;
export const DURACAO_MIN = 60;
export const INICIO_EXPEDIENTE = 9;
export const FIM_EXPEDIENTE = 19;
const DIA_MS = 24 * 60 * 60 * 1000;
/** A chave privada que marca no Google o evento criado pela Nina para um lead. */
export const CHAVE_CONTATO = "nina_contato_id";

export type EventoGoogle = {
  id?: string;
  status?: string;
  summary?: string;
  transparency?: string;
  hangoutLink?: string;
  location?: string;
  htmlLink?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
  attendees?: { email?: string; self?: boolean; responseStatus?: string }[];
  conferenceData?: { entryPoints?: { entryPointType?: string; uri?: string }[] };
  extendedProperties?: { private?: Record<string, string> };
};

export type Bloco = { inicio: number; fim: number };

/** "AAAA-MM-DD" local → ms do início do dia em Brasília. */
export function inicioDoDia(data: string): number {
  return Date.parse(`${data}T00:00:00${OFFSET}`);
}

/** ms → "AAAA-MM-DD" em Brasília. */
export function dataLocal(ms: number): string {
  return new Date(ms - OFFSET_MS).toISOString().slice(0, 10);
}

/** 0 = domingo … 6 = sábado, em Brasília. */
export function diaDaSemana(ms: number): number {
  return new Date(ms - OFFSET_MS).getUTCDay();
}

export function somarDias(data: string, n: number): string {
  return dataLocal(inicioDoDia(data) + n * DIA_MS + 12 * 60 * 60 * 1000);
}

/** A segunda-feira da semana da data. */
export function segundaDaSemana(data: string): string {
  const d = diaDaSemana(inicioDoDia(data) + 12 * 60 * 60 * 1000);
  return somarDias(data, d === 0 ? -6 : 1 - d);
}

/** Início e fim (ms) de um evento; dia inteiro vale do 0h do start.date ao 0h do end.date. */
export function blocoDoEvento(e: EventoGoogle): Bloco | null {
  const ini = e.start?.dateTime ? Date.parse(e.start.dateTime) : e.start?.date ? inicioDoDia(e.start.date) : NaN;
  const fim = e.end?.dateTime ? Date.parse(e.end.dateTime) : e.end?.date ? inicioDoDia(e.end.date) : NaN;
  return Number.isFinite(ini) && Number.isFinite(fim) && fim > ini ? { inicio: ini, fim } : null;
}

/** O evento ocupa a agenda? (cancelado, "disponível" ou recusado por mim não ocupa) */
export function ocupa(e: EventoGoogle): boolean {
  if (e.status === "cancelled" || e.transparency === "transparent") return false;
  return !e.attendees?.some((a) => a.self && a.responseStatus === "declined");
}

export function linkDaReuniao(e: EventoGoogle): string | null {
  if (e.hangoutLink) return e.hangoutLink;
  const video = e.conferenceData?.entryPoints?.find((p) => p.entryPointType === "video")?.uri;
  if (video) return video;
  const m = e.location?.match(/https:\/\/\S+/);
  return m ? m[0] : null;
}

/** O contato do evento: a marca da Nina, ou um convidado com o e-mail de um lead. */
export function contatoDoEvento(e: EventoGoogle, porEmail: Map<string, string>): string | null {
  const marcado = e.extendedProperties?.private?.[CHAVE_CONTATO];
  if (marcado) return marcado;
  for (const a of e.attendees ?? []) {
    const id = a.email && !a.self ? porEmail.get(a.email.trim().toLowerCase()) : undefined;
    if (id) return id;
  }
  return null;
}

/** Fora da regra: fim de semana, antes das 9h ou terminando depois das 19h. */
export function foraDoExpediente(inicio: number, fim: number): boolean {
  const d = diaDaSemana(inicio);
  if (d === 0 || d === 6) return true;
  const base = inicioDoDia(dataLocal(inicio));
  return inicio < base + INICIO_EXPEDIENTE * 3600_000 || fim > base + FIM_EXPEDIENTE * 3600_000;
}

/** Horários livres de 60 min, de hora em hora, seg–sex 9h–19h, entre `de` (data) e `ate` (exclusivo), depois de `agora`. */
export function horariosLivres(de: string, ate: string, ocupados: Bloco[], agora: number): Bloco[] {
  const livres: Bloco[] = [];
  for (let dia = de; dia < ate; dia = somarDias(dia, 1)) {
    const base = inicioDoDia(dia);
    const sem = diaDaSemana(base + 12 * 3600_000);
    if (sem === 0 || sem === 6) continue;
    for (let h = INICIO_EXPEDIENTE; h + 1 <= FIM_EXPEDIENTE; h++) {
      const b = { inicio: base + h * 3600_000, fim: base + (h + 1) * 3600_000 };
      if (b.inicio < agora) continue;
      if (!ocupados.some((o) => o.inicio < b.fim && o.fim > b.inicio)) livres.push(b);
    }
  }
  return livres;
}

/** Junta data "AAAA-MM-DD" e hora "HH:MM" de Brasília em ISO com fuso. */
export function isoLocal(data: string, hora: string): string {
  return `${data}T${hora}:00${OFFSET}`;
}
