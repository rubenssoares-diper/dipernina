// Modelos de mensagem (templates) da Meta pela Zernio, usados pelo follow-up fora da janela de
// 24 h. Docs: docs.zernio.com/platforms/whatsapp/templates e /inbox ("Send a template").
import { ler } from "../../../servidor/http";
import { ErroGateway, type ConexaoServidor } from "../../nucleo/tipos";
import { chamarZernio } from "./index";

export const IDIOMA_TEMPLATE = "pt_BR";

function ok(status: number) {
  return status >= 200 && status < 300;
}

/** Cria o modelo (categoria MARKETING) com {{1}} = nome do lead. Devolve o status da Meta. */
export async function criarTemplate(
  c: ConexaoServidor,
  nome: string,
  texto: string,
): Promise<string> {
  const temVariavel = texto.includes("{{1}}");
  const r = await chamarZernio(c, "POST", "/whatsapp/templates", {
    accountId: c.id_externo,
    name: nome,
    category: "MARKETING",
    language: IDIOMA_TEMPLATE,
    components: [
      {
        type: "body",
        text: texto,
        ...(temVariavel ? { example: { body_text: [["Ana"]] } } : {}),
      },
    ],
  });
  if (!ok(r.status)) {
    const msg = ler(r.corpo, "error") ?? ler(r.corpo, "message");
    throw new ErroGateway(`zernio_template_${r.status}${typeof msg === "string" ? `: ${msg.slice(0, 200)}` : ""}`, true);
  }
  const status = ler(r.corpo, "template", "status");
  return typeof status === "string" ? status : "PENDING";
}

/** O status atual de cada modelo, por nome (no idioma pt_BR). */
export async function statusDosTemplates(c: ConexaoServidor): Promise<Map<string, string>> {
  const r = await chamarZernio(
    c,
    "GET",
    `/whatsapp/templates?accountId=${encodeURIComponent(c.id_externo ?? "")}&language=${IDIOMA_TEMPLATE}`,
  );
  if (!ok(r.status)) throw new ErroGateway(`zernio_template_${r.status}`, false);
  const lista = ler(r.corpo, "templates");
  const mapa = new Map<string, string>();
  if (Array.isArray(lista)) {
    for (const t of lista) {
      const nome = ler(t, "name");
      const status = ler(t, "status");
      if (typeof nome === "string" && typeof status === "string") mapa.set(nome, status);
    }
  }
  return mapa;
}

/** Envia o modelo aprovado para o telefone (só dígitos). Devolve o id da mensagem. */
export async function enviarTemplate(
  c: ConexaoServidor,
  telefone: string,
  nome: string,
  parametros: string[],
): Promise<string | null> {
  const r = await chamarZernio(c, "POST", "/inbox/conversations", {
    accountId: c.id_externo,
    participantId: telefone.replace(/\D/g, ""),
    templateName: nome,
    templateLanguage: IDIOMA_TEMPLATE,
    templateParams: parametros,
  });
  if (!ok(r.status)) throw new ErroGateway(`zernio_template_envio_${r.status}`, true);
  const id = ler(r.corpo, "data", "messageId");
  return typeof id === "string" ? id : null;
}
