// Funções de servidor do cartão Follow-up da Configuração (só admin).
//   await lerFollowup()  → { ok, ativo, passos, gateway }
//   await salvarFollowup({ data: { ativo, passos } }) → { ok }
//   await pedirAprovacaoFollowup({ data: { indice } }) → { ok, status } (cria o modelo na Meta pela Zernio)
//   await atualizarStatusFollowup() → { ok, passos }
import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import type { PassoFollowup } from "./nucleo/followup";

export type EntradaSalvarFollowup = { ativo: boolean; passos: Pick<PassoFollowup, "atraso_min" | "texto">[] };

function lerSalvar(e: unknown): EntradaSalvarFollowup {
  const o = (e ?? {}) as Record<string, unknown>;
  const passos = Array.isArray(o["passos"]) ? o["passos"] : [];
  if (passos.length !== 7) throw new Error("passos_invalidos");
  return {
    ativo: o["ativo"] === true,
    passos: passos.map((p) => {
      const r = (p ?? {}) as Record<string, unknown>;
      const atraso = Number(r["atraso_min"]);
      if (!Number.isFinite(atraso) || atraso < 30 || atraso > 60 * 24 * 60) throw new Error("atraso_invalido");
      const texto = typeof r["texto"] === "string" ? r["texto"].trim().slice(0, 1000) : "";
      return { atraso_min: Math.round(atraso), texto };
    }),
  };
}

export const lerFollowup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { lerFollowupLogica } = await import("./followup-config.server");
    return lerFollowupLogica({ supabase: context.supabase, userId: context.userId });
  });

export const salvarFollowup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((e: EntradaSalvarFollowup) => lerSalvar(e))
  .handler(async ({ data, context }) => {
    const { salvarFollowupLogica } = await import("./followup-config.server");
    return salvarFollowupLogica({ supabase: context.supabase, userId: context.userId }, data);
  });

export const pedirAprovacaoFollowup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((e: { indice: number }) => {
    const i = Number((e as { indice?: unknown })?.indice);
    if (!Number.isInteger(i) || i < 0 || i > 6) throw new Error("indice_invalido");
    return { indice: i };
  })
  .handler(async ({ data, context }) => {
    const { pedirAprovacaoLogica } = await import("./followup-config.server");
    return pedirAprovacaoLogica({ supabase: context.supabase, userId: context.userId }, data.indice);
  });

export const atualizarStatusFollowup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { atualizarStatusLogica } = await import("./followup-config.server");
    return atualizarStatusLogica({ supabase: context.supabase, userId: context.userId });
  });
