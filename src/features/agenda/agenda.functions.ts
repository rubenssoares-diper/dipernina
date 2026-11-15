// Funções de servidor da aba Agenda (só admin). A lógica fica em agenda.server.ts, carregada por
// import() dentro do handler.
import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import type { EntradaCancelar, EntradaCriar, EntradaMudar, EntradaPeriodo } from "./agenda.server";

export type { ItemAgenda, LeadDaReuniao, ResultadoAcao, ResultadoAgenda } from "./agenda.server";

function obj(x: unknown): Record<string, unknown> {
  if (!x || typeof x !== "object" || Array.isArray(x)) throw new Error("Pedido inválido.");
  return x as Record<string, unknown>;
}
function txt(e: Record<string, unknown>, k: string, max = 200): string {
  const v = e[k];
  if (typeof v !== "string" || v.length > max) throw new Error(`Pedido inválido: ${k}.`);
  return v;
}
const ID_GOOGLE = /^[A-Za-z0-9_-]{1,1024}$/;
const UUID = /^[0-9a-f-]{36}$/i;

export const listarAgenda = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((x: EntradaPeriodo) => {
    const e = obj(x);
    return { de: txt(e, "de", 10), ate: txt(e, "ate", 10) };
  })
  .handler(async ({ data, context }) => {
    const { listarAgendaLogica } = await import("./agenda.server");
    return listarAgendaLogica({ supabase: context.supabase, userId: context.userId }, data);
  });

export const criarReuniao = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((x: EntradaCriar) => {
    const e = obj(x);
    const contatoId = txt(e, "contatoId", 36);
    if (!UUID.test(contatoId)) throw new Error("Pedido inválido: contatoId.");
    return { contatoId, inicio: txt(e, "inicio", 40), titulo: txt(e, "titulo", 200), avisarPorEmail: e["avisarPorEmail"] === true };
  })
  .handler(async ({ data, context }) => {
    const { criarReuniaoLogica } = await import("./agenda.server");
    return criarReuniaoLogica({ supabase: context.supabase, userId: context.userId }, data);
  });

export const mudarReuniao = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((x: EntradaMudar) => {
    const e = obj(x);
    const eventoId = txt(e, "eventoId", 1024);
    if (!ID_GOOGLE.test(eventoId)) throw new Error("Pedido inválido: eventoId.");
    return { eventoId, inicio: txt(e, "inicio", 40) };
  })
  .handler(async ({ data, context }) => {
    const { mudarReuniaoLogica } = await import("./agenda.server");
    return mudarReuniaoLogica({ supabase: context.supabase, userId: context.userId }, data);
  });

export const cancelarReuniao = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((x: EntradaCancelar) => {
    const e = obj(x);
    const eventoId = txt(e, "eventoId", 1024);
    if (!ID_GOOGLE.test(eventoId)) throw new Error("Pedido inválido: eventoId.");
    return { eventoId };
  })
  .handler(async ({ data, context }) => {
    const { cancelarReuniaoLogica } = await import("./agenda.server");
    return cancelarReuniaoLogica({ supabase: context.supabase, userId: context.userId }, data);
  });
