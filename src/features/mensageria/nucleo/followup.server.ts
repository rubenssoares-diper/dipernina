// Passada do follow-up no worker (docs/spec-followup.md). Lotes pequenos, e cada tentativa é
// reservada com UPDATE condicional (tentativa anterior + próximo horário ainda gravado), então
// duas passadas ao mesmo tempo não mandam a mesma tentativa duas vezes.
// - Armar: a última mensagem é da Nina, depois da última tentativa → grava o próximo horário.
// - Vencido: dentro da janela (gateway não oficial, ou lead falou há menos de 24 h), a conversa
//   ganha responder_apos e a Nina escreve (responder.server.ts reconhece o follow-up). Fora dela,
//   na Zernio, vai o modelo aprovado da tentativa; sem modelo aprovado, a tentativa é pulada.
// - O lead respondeu: o gatilho do banco zera a sequência. Pediu para parar: followup_parado_em.
import { supabaseAdmin } from "@/integrations/supabase/client.server";

import { enviarTemplate } from "../gateways/zernio/templates.server";
import { carregarConexao } from "./conexoes.server";
import { MAX_TENTATIVAS, normalizarPassos, preencherTexto, proximoFollowup, type PassoFollowup } from "./followup";

const LOTE_ARMAR = 50;
const LOTE_VENCIDOS = 5;
const JANELA_MS = 24 * 60 * 60 * 1000;

export type ResumoFollowup = { armados: number; enviados: number; pulados: number; parados: number };

type Conversa = {
  id: string;
  contato_id: string;
  conexao_id: string | null;
  modo: string;
  followup_tentativa: number;
  followup_proximo_em: string | null;
  followup_ultimo_em: string | null;
  ultima_da_nina_em: string | null;
  ultima_do_lead_em: string | null;
};

const COLUNAS =
  "id, contato_id, conexao_id, modo, followup_tentativa, followup_proximo_em, followup_ultimo_em, ultima_da_nina_em, ultima_do_lead_em";

const ms = (v: string | null) => (v ? Date.parse(v) : NaN);

export async function lerConfigFollowup(): Promise<{ ativo: boolean; passos: PassoFollowup[] }> {
  const { data, error } = await supabaseAdmin
    .from("configuracao")
    .select("followup_ativo, followup_passos")
    .eq("id", 1)
    .maybeSingle();
  if (error) throw new Error("followup_config");
  return { ativo: data?.followup_ativo === true, passos: normalizarPassos(data?.followup_passos) };
}

export async function passarFollowups(agora: number = Date.now()): Promise<ResumoFollowup> {
  const resumo: ResumoFollowup = { armados: 0, enviados: 0, pulados: 0, parados: 0 };
  const { ativo, passos } = await lerConfigFollowup();
  if (!ativo) return resumo;

  // 1. Armar
  const { data: livres, error: e1 } = await supabaseAdmin
    .from("conversas")
    .select(COLUNAS)
    .is("followup_proximo_em", null)
    .is("followup_parado_em", null)
    .eq("modo", "nina")
    .lt("followup_tentativa", MAX_TENTATIVAS)
    .not("ultima_da_nina_em", "is", null)
    .not("ultima_do_lead_em", "is", null)
    .order("ultima_da_nina_em", { ascending: false })
    .limit(LOTE_ARMAR);
  if (e1) throw new Error("followup_armar");
  for (const c of (livres ?? []) as Conversa[]) {
    const nina = ms(c.ultima_da_nina_em);
    if (!(nina > ms(c.ultima_do_lead_em))) continue;
    if (c.followup_ultimo_em && !(nina > ms(c.followup_ultimo_em))) continue;
    const proximo = proximoFollowup(nina, c.followup_tentativa, passos);
    if (proximo === null) continue;
    const { data } = await supabaseAdmin
      .from("conversas")
      .update({ followup_proximo_em: new Date(proximo).toISOString() })
      .eq("id", c.id)
      .eq("followup_tentativa", c.followup_tentativa)
      .is("followup_proximo_em", null)
      .select("id");
    if (data?.length) resumo.armados++;
  }

  // 2. Vencidos
  const { data: vencidos, error: e2 } = await supabaseAdmin
    .from("conversas")
    .select(COLUNAS)
    .lte("followup_proximo_em", new Date(agora).toISOString())
    .is("followup_parado_em", null)
    .order("followup_proximo_em", { ascending: true })
    .limit(LOTE_VENCIDOS);
  if (e2) throw new Error("followup_vencidos");

  for (const c of (vencidos ?? []) as Conversa[]) {
    const { data: contato } = await supabaseAdmin
      .from("contatos")
      .select("nome, nome_whatsapp, telefone, etapas(tipo)")
      .eq("id", c.contato_id)
      .maybeSingle();
    const tipoEtapa = (contato?.etapas as { tipo?: string } | null)?.tipo;
    const agoraIso = new Date(agora).toISOString();

    // equipe assumiu, ou negócio ganho/perdido: para até a Nina falar de novo
    if (c.modo !== "nina" || tipoEtapa === "ganho" || tipoEtapa === "perdido") {
      await supabaseAdmin
        .from("conversas")
        .update({ followup_proximo_em: null, followup_ultimo_em: agoraIso })
        .eq("id", c.id)
        .eq("followup_tentativa", c.followup_tentativa);
      resumo.parados++;
      continue;
    }

    // reserva a tentativa
    const indice = c.followup_tentativa;
    const { data: reservada } = await supabaseAdmin
      .from("conversas")
      .update({
        followup_tentativa: indice + 1,
        followup_proximo_em: null,
        followup_ultimo_em: agoraIso,
      })
      .eq("id", c.id)
      .eq("followup_tentativa", indice)
      .not("followup_proximo_em", "is", null)
      .select("id");
    if (!reservada?.length) continue;

    const conexao = c.conexao_id ? await carregarConexao(c.conexao_id) : null;
    const lead = ms(c.ultima_do_lead_em);
    const naJanela = conexao !== null && (!conexao.oficial || agora - lead < JANELA_MS);

    if (naJanela) {
      await supabaseAdmin.from("conversas").update({ responder_apos: agoraIso }).eq("id", c.id);
      resumo.enviados++;
      continue;
    }

    const passo = passos[indice];
    const nome = contato?.nome ?? contato?.nome_whatsapp ?? null;
    const podeModelo =
      conexao?.gateway === "zernio" &&
      passo?.template_nome &&
      passo.template_status === "APPROVED" &&
      contato?.telefone;
    if (podeModelo && conexao && passo?.template_nome && contato?.telefone) {
      try {
        const idExterno = await enviarTemplate(conexao, contato.telefone, passo.template_nome, [
          nome?.trim() || "tudo bem",
        ]);
        const texto = preencherTexto(passo.texto, nome);
        await supabaseAdmin.from("mensagens").insert({
          conversa_id: c.id,
          conexao_id: conexao.id,
          direcao: "saida",
          origem: "nina",
          tipo: "texto",
          status: "enviada",
          texto,
          id_externo: idExterno,
        });
        await supabaseAdmin
          .from("conversas")
          .update({ ultima_da_nina_em: new Date().toISOString() })
          .eq("id", c.id);
        resumo.enviados++;
        continue;
      } catch (erro) {
        console.error("followup_template_falhou", (erro as Error).message?.slice(0, 80));
      }
    }

    // sem como mandar: pula esta tentativa e agenda a seguinte
    const seguinte = proximoFollowup(agora, indice + 1, passos);
    await supabaseAdmin
      .from("conversas")
      .update({ followup_proximo_em: seguinte ? new Date(seguinte).toISOString() : null })
      .eq("id", c.id)
      .eq("followup_tentativa", indice + 1);
    resumo.pulados++;
  }
  return resumo;
}
