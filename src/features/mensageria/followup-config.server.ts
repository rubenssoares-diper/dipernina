// Lógica do cartão Follow-up (só admin; confere pelo eh_admin do próprio usuário).
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Json } from "@/integrations/supabase/types";

import { membroAdmin, type ContextoUsuario } from "./configuracao.server";
import { criarTemplate, statusDosTemplates } from "./gateways/zernio/templates.server";
import { carregarConexao } from "./nucleo/conexoes.server";
import { nomeDoTemplate, normalizarPassos, textoDoTemplate, type PassoFollowup } from "./nucleo/followup";
import type { EntradaSalvarFollowup } from "./followup.functions";

const SEM_ACESSO = { ok: false as const, erro: "sem_acesso" };

async function ler() {
  const { data, error } = await supabaseAdmin
    .from("configuracao")
    .select("followup_ativo, followup_passos")
    .eq("id", 1)
    .maybeSingle();
  if (error) throw new Error("followup_ler");
  return { ativo: data?.followup_ativo === true, passos: normalizarPassos(data?.followup_passos) };
}

async function gravar(campos: { followup_ativo?: boolean; followup_passos?: PassoFollowup[] }) {
  const { data, error } = await supabaseAdmin
    .from("configuracao")
    .update({
      ...(campos.followup_ativo !== undefined ? { followup_ativo: campos.followup_ativo } : {}),
      ...(campos.followup_passos ? { followup_passos: campos.followup_passos as unknown as NonNullable<Json> } : {}),
    })
    .eq("id", 1)
    .select("id");
  if (error || !data?.length) throw new Error("followup_gravar");
}

async function conexaoAtiva() {
  const { data } = await supabaseAdmin.from("conexoes").select("id, gateway").eq("ativa", true).limit(1).maybeSingle();
  return data;
}

export async function lerFollowupLogica(ctx: ContextoUsuario) {
  if (!(await membroAdmin(ctx))) return SEM_ACESSO;
  const [cfg, cx] = await Promise.all([ler(), conexaoAtiva()]);
  return { ok: true as const, ...cfg, gateway: (cx?.gateway as string | undefined) ?? null };
}

export async function salvarFollowupLogica(ctx: ContextoUsuario, e: EntradaSalvarFollowup) {
  if (!(await membroAdmin(ctx))) return SEM_ACESSO;
  const atual = await ler();
  const passos = atual.passos.map((p, i) => {
    const novo = e.passos[i]!;
    // texto mudou: o modelo aprovado deixa de valer (precisa de nova aprovação)
    const mudouTexto = novo.texto !== p.texto;
    return {
      atraso_min: novo.atraso_min,
      texto: novo.texto,
      template_nome: mudouTexto ? null : p.template_nome,
      template_status: mudouTexto ? null : p.template_status,
    };
  });
  try {
    await gravar({ followup_ativo: e.ativo, followup_passos: passos });
  } catch {
    return { ok: false as const, erro: "erro_ao_gravar" };
  }
  return { ok: true as const, passos };
}

export async function pedirAprovacaoLogica(ctx: ContextoUsuario, indice: number) {
  if (!(await membroAdmin(ctx))) return SEM_ACESSO;
  const cx = await conexaoAtiva();
  if (!cx || cx.gateway !== "zernio") return { ok: false as const, erro: "so_zernio" };
  const conexao = await carregarConexao(cx.id);
  if (!conexao) return { ok: false as const, erro: "sem_conexao" };
  const { passos } = await ler();
  const passo = passos[indice]!;
  if (!passo.texto.trim()) return { ok: false as const, erro: "texto_vazio" };
  const versao = Math.floor(Date.now() / 1000) % 100000;
  const nome = nomeDoTemplate(indice, versao);
  let status: string;
  try {
    status = await criarTemplate(conexao, nome, textoDoTemplate(passo.texto));
  } catch (erro) {
    return { ok: false as const, erro: (erro as Error).message.slice(0, 200) };
  }
  passos[indice] = { ...passo, template_nome: nome, template_status: status };
  await gravar({ followup_passos: passos });
  return { ok: true as const, passos };
}

export async function atualizarStatusLogica(ctx: ContextoUsuario) {
  if (!(await membroAdmin(ctx))) return SEM_ACESSO;
  const cx = await conexaoAtiva();
  if (!cx || cx.gateway !== "zernio") return { ok: false as const, erro: "so_zernio" };
  const conexao = await carregarConexao(cx.id);
  if (!conexao) return { ok: false as const, erro: "sem_conexao" };
  const { passos } = await ler();
  let mapa: Map<string, string>;
  try {
    mapa = await statusDosTemplates(conexao);
  } catch (erro) {
    return { ok: false as const, erro: (erro as Error).message.slice(0, 200) };
  }
  const novos = passos.map((p) =>
    p.template_nome && mapa.has(p.template_nome) ? { ...p, template_status: mapa.get(p.template_nome)! } : p,
  );
  await gravar({ followup_passos: novos });
  return { ok: true as const, passos: novos };
}
