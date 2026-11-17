// Avisa a equipe no WhatsApp quando a Nina passa um lead para humano (motivo nina_passou).
// Roda no ciclo do worker. Cada conversa é reservada com UPDATE condicional em aviso_equipe_em,
// então duas passadas não avisam duas vezes. Vai pelo modelo aprovado na Meta (Zernio), que
// chega mesmo fora da janela de 24 h. Sem modelo aprovado ou sem número cadastrado: não avisa.
import { generateText } from "ai";

import { supabaseAdmin } from "@/integrations/supabase/client.server";

import { enviarTemplate } from "../gateways/zernio/templates.server";
import { lerChaveUtilizavel } from "../ia/chaves.server";
import { carregarHistorico, marcadorDe } from "../ia/historico.server";
import { criarModelo, opcoesDoProvedor } from "../ia/modelo.server";
import { carregarConexao, conexaoAtiva } from "../nucleo/conexoes.server";
import { lerResumo, NOME_TEMPLATE_AVISO, parametrosAviso, type ResumoAviso } from "./aviso";

const LOTE = 3;
/** Só passagens recentes: não avisa de leads antigos quando a função é ligada. */
const RECENTE_MS = 6 * 60 * 60 * 1000;

async function resumir(conversaId: string): Promise<ResumoAviso> {
  const vazio = { quer: "", combinado: "", proximo: "Ver a conversa no app" };
  const lida = await lerChaveUtilizavel("resposta");
  if (!lida.ok) return vazio;
  const historico = await carregarHistorico(conversaId);
  const texto = historico
    .map((m) => `${m.direcao === "entrada" ? "Lead" : "Nina"}: ${marcadorDe(m)}`)
    .join("\n")
    .slice(-12000);
  try {
    const r = await generateText({
      model: criarModelo(lida.chave),
      instructions:
        "Você resume um atendimento de WhatsApp para o vendedor que vai assumir. Responda só com " +
        "3 linhas, em português, cada uma com no máximo 25 palavras, sem emojis:\n" +
        "QUER: o que o lead quer\nCOMBINADO: o que a Nina já alinhou com ele (horários, valores, envios)\n" +
        "PROXIMO: o que o vendedor deve falar ou fazer ao chamar",
      messages: [{ role: "user", content: texto || "(sem mensagens)" }],
      providerOptions: opcoesDoProvedor(lida.chave.provedor),
      maxRetries: 1,
      abortSignal: AbortSignal.timeout(20000),
    });
    const resumo = lerResumo(r.text);
    return { ...resumo, proximo: resumo.proximo || vazio.proximo };
  } catch {
    return vazio;
  }
}

export async function passarAvisos(agora: number = Date.now()): Promise<number> {
  const { data: cfg } = await supabaseAdmin
    .from("configuracao")
    .select("aviso_template_nome, aviso_template_status")
    .eq("id", 1)
    .maybeSingle();
  if (cfg?.aviso_template_status !== "APPROVED") return 0;
  const nomeTemplate = cfg.aviso_template_nome ?? NOME_TEMPLATE_AVISO;

  const { data: numeros } = await supabaseAdmin.from("avisos_equipe").select("telefone").eq("ativo", true);
  if (!numeros?.length) return 0;

  const desde = new Date(agora - RECENTE_MS).toISOString();
  const { data: conversas, error } = await supabaseAdmin
    .from("conversas")
    .select("id, contato_id, conexao_id, aguardando_humano_desde, aviso_equipe_em")
    .eq("modo", "humano")
    .eq("motivo_humano", "nina_passou")
    .gte("aguardando_humano_desde", desde)
    .order("aguardando_humano_desde", { ascending: true })
    .limit(20);
  if (error) throw new Error("avisos_ler");

  let enviados = 0;
  for (const c of conversas ?? []) {
    if (enviados >= LOTE) break;
    if (!c.aguardando_humano_desde) continue;
    if (c.aviso_equipe_em && c.aviso_equipe_em >= c.aguardando_humano_desde) continue;
    // reserva
    let reserva = supabaseAdmin
      .from("conversas")
      .update({ aviso_equipe_em: new Date(agora).toISOString() })
      .eq("id", c.id);
    reserva = c.aviso_equipe_em ? reserva.eq("aviso_equipe_em", c.aviso_equipe_em) : reserva.is("aviso_equipe_em", null);
    const { data: ok } = await reserva.select("id");
    if (!ok?.length) continue;

    const conexao = (c.conexao_id ? await carregarConexao(c.conexao_id) : null) ?? (await conexaoAtiva());
    if (conexao?.gateway !== "zernio") continue;
    const { data: contato } = await supabaseAdmin
      .from("contatos")
      .select("nome, nome_whatsapp, empresa, telefone")
      .eq("id", c.contato_id)
      .maybeSingle();
    const resumo = await resumir(c.id);
    const params = parametrosAviso({
      nome: contato?.nome ?? contato?.nome_whatsapp ?? null,
      empresa: contato?.empresa ?? null,
      telefone: contato?.telefone ?? null,
      resumo,
    });
    for (const n of numeros) {
      try {
        await enviarTemplate(conexao, n.telefone, nomeTemplate, params);
      } catch (erro) {
        console.error("aviso_equipe_falhou", (erro as Error).message?.slice(0, 80));
      }
    }
    enviados++;
  }
  return enviados;
}
