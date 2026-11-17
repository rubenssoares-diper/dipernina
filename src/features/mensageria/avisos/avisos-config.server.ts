// Modelo do aviso à equipe na Meta, pela Zernio (só admin).
import { supabaseAdmin } from "@/integrations/supabase/client.server";

import { membroAdmin, type ContextoUsuario } from "../configuracao.server";
import { chamarZernio } from "../gateways/zernio/index";
import { IDIOMA_TEMPLATE, statusDosTemplates } from "../gateways/zernio/templates.server";
import { conexaoAtiva } from "../nucleo/conexoes.server";
import { EXEMPLO_AVISO, NOME_TEMPLATE_AVISO, TEXTO_TEMPLATE_AVISO } from "./aviso";

const SEM_ACESSO = { ok: false as const, erro: "sem_acesso" };

async function gravar(status: string | null) {
  const { data, error } = await supabaseAdmin
    .from("configuracao")
    .update({ aviso_template_nome: NOME_TEMPLATE_AVISO, aviso_template_status: status })
    .eq("id", 1)
    .select("id");
  if (error || !data?.length) throw new Error("aviso_gravar");
}

export async function lerAvisoLogica(ctx: ContextoUsuario) {
  if (!(await membroAdmin(ctx))) return SEM_ACESSO;
  const [{ data }, cx] = await Promise.all([
    supabaseAdmin.from("configuracao").select("aviso_template_status").eq("id", 1).maybeSingle(),
    conexaoAtiva(),
  ]);
  let status = data?.aviso_template_status ?? null;
  if (cx?.gateway === "zernio" && status && status !== "APPROVED") {
    try {
      const novo = (await statusDosTemplates(cx)).get(NOME_TEMPLATE_AVISO);
      if (novo && novo !== status) {
        status = novo;
        await gravar(novo);
      }
    } catch {
      /* mantém o último status */
    }
  }
  return { ok: true as const, status, gateway: cx?.gateway ?? null, texto: TEXTO_TEMPLATE_AVISO };
}

export async function pedirAprovacaoAvisoLogica(ctx: ContextoUsuario) {
  if (!(await membroAdmin(ctx))) return SEM_ACESSO;
  const cx = await conexaoAtiva();
  if (cx?.gateway !== "zernio") return { ok: false as const, erro: "sem_zernio" };
  const r = await chamarZernio(cx, "POST", "/whatsapp/templates", {
    accountId: cx.id_externo,
    name: NOME_TEMPLATE_AVISO,
    category: "UTILITY",
    language: IDIOMA_TEMPLATE,
    components: [{ type: "body", text: TEXTO_TEMPLATE_AVISO, example: { body_text: [EXEMPLO_AVISO] } }],
  });
  if (r.status < 200 || r.status >= 300) {
    // já existe: lê o status atual
    try {
      const atual = (await statusDosTemplates(cx)).get(NOME_TEMPLATE_AVISO);
      if (atual) {
        await gravar(atual);
        return { ok: true as const, status: atual };
      }
    } catch {
      /* segue para o erro */
    }
    return { ok: false as const, erro: `zernio_${r.status}` };
  }
  await gravar("PENDING");
  return { ok: true as const, status: "PENDING" };
}
