// A aba Agenda no servidor (docs/spec-aba-agenda.md). Só admin. Lê a agenda principal do Google
// conectado e devolve: compromissos sem lead só como "Ocupado" (sem título, convidados nem link) e
// as reuniões com lead completas. Criar, mudar e cancelar só valem para reuniões com lead.
import { membroAdmin, type ContextoUsuario } from "@/features/mensageria/configuracao.server";

import {
  CHAVE_CONTATO,
  DURACAO_MIN,
  blocoDoEvento,
  contatoDoEvento,
  foraDoExpediente,
  horariosLivres,
  inicioDoDia,
  linkDaReuniao,
  ocupa,
  type EventoGoogle,
} from "./regras";

const GATEWAY = "https://connector-gateway.lovable.dev/google_calendar/calendar/v3";
const AGENDA = "/calendars/primary/events";

export type LeadDaReuniao = {
  id: string;
  nome: string;
  telefone: string | null;
  email: string | null;
  empresa: string | null;
  etapa: string | null;
  resumo: string | null;
  conversaId: string | null;
  ultimaMensagemEm: string | null;
};

export type ItemAgenda =
  | { tipo: "ocupado"; inicio: string; fim: string; diaInteiro: boolean }
  | {
      tipo: "reuniao";
      id: string;
      inicio: string;
      fim: string;
      titulo: string;
      link: string | null;
      abrirNoGoogle: string | null;
      convidados: string[];
      lead: LeadDaReuniao;
    };

export type ResultadoAgenda =
  | { ok: true; itens: ItemAgenda[]; livres: { inicio: string; fim: string }[] }
  | { ok: false; erro: "sem_acesso" | "agenda_nao_conectada" | "agenda_indisponivel" | "invalido" | "nao_e_reuniao_de_lead"; mensagem?: string };

export type EntradaPeriodo = { de: string; ate: string };
export type EntradaCriar = { contatoId: string; inicio: string; titulo: string; avisarPorEmail: boolean };
export type EntradaMudar = { eventoId: string; inicio: string };
export type EntradaCancelar = { eventoId: string };
export type ResultadoAcao =
  | { ok: true; eventoId: string; link: string | null; inicio: string; fim: string; foraDoExpediente: boolean }
  | Extract<ResultadoAgenda, { ok: false }>;

const SEM_ACESSO = { ok: false, erro: "sem_acesso" } as const;

class FalhaAgenda extends Error {}

async function google(metodo: string, caminho: string, corpo?: unknown): Promise<unknown> {
  const lovable = process.env["LOVABLE_API_KEY"];
  const chave = process.env["GOOGLE_CALENDAR_API_KEY"];
  if (!lovable || !chave) throw new FalhaAgenda("agenda_nao_conectada");
  const r = await fetch(`${GATEWAY}${caminho}`, {
    method: metodo,
    headers: {
      Authorization: `Bearer ${lovable}`,
      "X-Connection-Api-Key": chave,
      ...(corpo ? { "Content-Type": "application/json" } : {}),
    },
    body: corpo ? JSON.stringify(corpo) : undefined,
    signal: AbortSignal.timeout(10_000),
  });
  if (!r.ok) {
    const texto = await r.text();
    console.error("Agenda: Google respondeu", r.status, texto.slice(0, 300));
    throw new FalhaAgenda("agenda_indisponivel");
  }
  return r.status === 204 ? null : r.json();
}

function falha(e: unknown): Extract<ResultadoAgenda, { ok: false }> {
  if (e instanceof FalhaAgenda && e.message === "agenda_nao_conectada") return { ok: false, erro: "agenda_nao_conectada" };
  if (!(e instanceof FalhaAgenda)) console.error("Agenda: erro", (e as Error)?.message);
  return { ok: false, erro: "agenda_indisponivel" };
}

async function lerLeads(ctx: ContextoUsuario, ids: string[]): Promise<Map<string, LeadDaReuniao>> {
  const mapa = new Map<string, LeadDaReuniao>();
  if (!ids.length) return mapa;
  const { data, error } = await ctx.supabase
    .from("contatos")
    .select("id, nome, nome_whatsapp, telefone, email, empresa, resumo_nina, etapas(nome), conversas(id, ultima_mensagem_em)")
    .in("id", ids);
  if (error) throw new Error("ler_contatos");
  for (const c of data ?? []) {
    const conversa = (c.conversas as { id: string; ultima_mensagem_em: string | null }[] | null)?.[0];
    mapa.set(c.id, {
      id: c.id,
      nome: c.nome ?? c.nome_whatsapp ?? c.telefone ?? "Lead",
      telefone: c.telefone,
      email: c.email,
      empresa: c.empresa,
      etapa: (c.etapas as { nome?: string } | null)?.nome ?? null,
      resumo: c.resumo_nina,
      conversaId: conversa?.id ?? null,
      ultimaMensagemEm: conversa?.ultima_mensagem_em ?? null,
    });
  }
  return mapa;
}

async function emailsDosLeads(ctx: ContextoUsuario): Promise<Map<string, string>> {
  const { data, error } = await ctx.supabase.from("contatos").select("id, email").not("email", "is", null).limit(5000);
  if (error) throw new Error("ler_contatos");
  return new Map((data ?? []).map((c) => [String(c.email).trim().toLowerCase(), c.id]));
}

const DATA = /^\d{4}-\d{2}-\d{2}$/;

export async function listarAgendaLogica(ctx: ContextoUsuario, e: EntradaPeriodo): Promise<ResultadoAgenda> {
  if (!(await membroAdmin(ctx))) return SEM_ACESSO;
  if (!DATA.test(e.de) || !DATA.test(e.ate) || e.ate <= e.de) return { ok: false, erro: "invalido" };
  const timeMin = new Date(inicioDoDia(e.de)).toISOString();
  const timeMax = new Date(inicioDoDia(e.ate)).toISOString();
  if (inicioDoDia(e.ate) - inicioDoDia(e.de) > 45 * 86400_000) return { ok: false, erro: "invalido" };
  try {
    const eventos: EventoGoogle[] = [];
    let pagina: string | undefined;
    do {
      const q = new URLSearchParams({ timeMin, timeMax, singleEvents: "true", orderBy: "startTime", maxResults: "250" });
      if (pagina) q.set("pageToken", pagina);
      const r = (await google("GET", `${AGENDA}?${q}`)) as { items?: EventoGoogle[]; nextPageToken?: string };
      eventos.push(...(r.items ?? []));
      pagina = r.nextPageToken;
    } while (pagina && eventos.length < 2000);

    const porEmail = await emailsDosLeads(ctx);
    const ativos = eventos.filter(ocupa);
    const idsLead = ativos.map((ev) => contatoDoEvento(ev, porEmail)).filter((x): x is string => !!x);
    const leads = await lerLeads(ctx, [...new Set(idsLead)]);

    const itens: ItemAgenda[] = [];
    const blocos = [];
    for (const ev of ativos) {
      const b = blocoDoEvento(ev);
      if (!b) continue;
      blocos.push(b);
      const contato = contatoDoEvento(ev, porEmail);
      const lead = contato ? leads.get(contato) : undefined;
      const inicio = new Date(b.inicio).toISOString();
      const fim = new Date(b.fim).toISOString();
      if (lead && ev.id) {
        itens.push({
          tipo: "reuniao",
          id: ev.id,
          inicio,
          fim,
          titulo: ev.summary ?? `Reunião com ${lead.nome}`,
          link: linkDaReuniao(ev),
          abrirNoGoogle: ev.htmlLink ?? null,
          convidados: (ev.attendees ?? []).filter((a) => !a.self && a.email).map((a) => a.email!),
          lead,
        });
      } else {
        itens.push({ tipo: "ocupado", inicio, fim, diaInteiro: !ev.start?.dateTime });
      }
    }
    const livres = horariosLivres(e.de, e.ate, blocos, Date.now()).map((b) => ({
      inicio: new Date(b.inicio).toISOString(),
      fim: new Date(b.fim).toISOString(),
    }));
    return { ok: true, itens, livres };
  } catch (erro) {
    return falha(erro);
  }
}

function lerInicio(iso: string): { inicio: number; fim: number } | null {
  const ini = Date.parse(iso);
  if (!Number.isFinite(ini)) return null;
  return { inicio: ini, fim: ini + DURACAO_MIN * 60_000 };
}

function resultado(ev: EventoGoogle, b: { inicio: number; fim: number }): ResultadoAcao {
  return {
    ok: true,
    eventoId: ev.id ?? "",
    link: linkDaReuniao(ev),
    inicio: new Date(b.inicio).toISOString(),
    fim: new Date(b.fim).toISOString(),
    foraDoExpediente: foraDoExpediente(b.inicio, b.fim),
  };
}

/** Confere que o evento é uma reunião com lead (as outras não se mexem pela Nina). */
async function eventoDeLead(ctx: ContextoUsuario, id: string): Promise<EventoGoogle | null> {
  const ev = (await google("GET", `${AGENDA}/${encodeURIComponent(id)}`)) as EventoGoogle;
  const contato = contatoDoEvento(ev, await emailsDosLeads(ctx));
  if (!contato) return null;
  const leads = await lerLeads(ctx, [contato]);
  return leads.has(contato) ? ev : null;
}

export async function criarReuniaoLogica(ctx: ContextoUsuario, e: EntradaCriar): Promise<ResultadoAcao> {
  if (!(await membroAdmin(ctx))) return SEM_ACESSO;
  const b = lerInicio(e.inicio);
  if (!b) return { ok: false, erro: "invalido" };
  try {
    const lead = (await lerLeads(ctx, [e.contatoId])).get(e.contatoId);
    if (!lead) return { ok: false, erro: "invalido", mensagem: "Lead não encontrado." };
    const sendUpdates = e.avisarPorEmail && lead.email ? "all" : "none";
    const ev = (await google("POST", `${AGENDA}?conferenceDataVersion=1&sendUpdates=${sendUpdates}`, {
      summary: e.titulo.trim() || `Reunião com ${lead.nome}`,
      description: lead.telefone ? `Lead da Nina · WhatsApp ${lead.telefone}` : "Lead da Nina",
      start: { dateTime: new Date(b.inicio).toISOString(), timeZone: "America/Sao_Paulo" },
      end: { dateTime: new Date(b.fim).toISOString(), timeZone: "America/Sao_Paulo" },
      attendees: lead.email ? [{ email: lead.email }] : [],
      conferenceData: { createRequest: { requestId: crypto.randomUUID(), conferenceSolutionKey: { type: "hangoutsMeet" } } },
      extendedProperties: { private: { [CHAVE_CONTATO]: lead.id } },
    })) as EventoGoogle;
    return resultado(ev, b);
  } catch (erro) {
    return falha(erro);
  }
}

export async function mudarReuniaoLogica(ctx: ContextoUsuario, e: EntradaMudar): Promise<ResultadoAcao> {
  if (!(await membroAdmin(ctx))) return SEM_ACESSO;
  const b = lerInicio(e.inicio);
  if (!b) return { ok: false, erro: "invalido" };
  try {
    const antes = await eventoDeLead(ctx, e.eventoId);
    if (!antes) return { ok: false, erro: "nao_e_reuniao_de_lead" };
    const dur = (() => {
      const x = blocoDoEvento(antes);
      return x ? x.fim - x.inicio : DURACAO_MIN * 60_000;
    })();
    const novo = { inicio: b.inicio, fim: b.inicio + dur };
    const ev = (await google("PATCH", `${AGENDA}/${encodeURIComponent(e.eventoId)}?sendUpdates=all`, {
      start: { dateTime: new Date(novo.inicio).toISOString(), timeZone: "America/Sao_Paulo" },
      end: { dateTime: new Date(novo.fim).toISOString(), timeZone: "America/Sao_Paulo" },
    })) as EventoGoogle;
    return resultado(ev, novo);
  } catch (erro) {
    return falha(erro);
  }
}

export async function cancelarReuniaoLogica(ctx: ContextoUsuario, e: EntradaCancelar): Promise<ResultadoAcao> {
  if (!(await membroAdmin(ctx))) return SEM_ACESSO;
  try {
    const antes = await eventoDeLead(ctx, e.eventoId);
    if (!antes) return { ok: false, erro: "nao_e_reuniao_de_lead" };
    const b = blocoDoEvento(antes) ?? { inicio: 0, fim: 0 };
    await google("DELETE", `${AGENDA}/${encodeURIComponent(e.eventoId)}?sendUpdates=all`);
    return resultado(antes, b);
  } catch (erro) {
    return falha(erro);
  }
}
