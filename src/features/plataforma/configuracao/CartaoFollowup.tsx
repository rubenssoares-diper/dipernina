// Cartão Follow-up da Configuração: liga/desliga, os 7 intervalos e textos-base, e o status de
// aprovação de cada modelo na Meta (pela Zernio). Carrega e salva sozinho (só admin).
import { useEffect, useState } from "react";

import { Botao } from "@/components/subido";
import {
  atualizarStatusFollowup,
  lerFollowup,
  pedirAprovacaoFollowup,
  salvarFollowup,
} from "@/features/mensageria/followup.functions";
import type { PassoFollowup } from "@/features/mensageria/nucleo/followup";

import { type Classes } from "@/components/subido/cx";

import estilos from "./CartaoFollowup.module.css";

const s = estilos as Classes<
  "cartao" | "topo" | "titulo" | "apoio" | "lista" | "passo" | "linha" | "numero" | "campo" | "unidade" | "texto" | "status" | "acoes" | "chave" | "aviso"
>;

type Unidade = "h" | "d";

function paraTela(min: number): { valor: number; unidade: Unidade } {
  return min % 1440 === 0 ? { valor: min / 1440, unidade: "d" } : { valor: Math.round((min / 60) * 10) / 10, unidade: "h" };
}

const STATUS: Record<string, { rotulo: string; tom: string }> = {
  APPROVED: { rotulo: "Aprovado pela Meta", tom: "ok" },
  PENDING: { rotulo: "Em análise na Meta (até 24 h)", tom: "atencao" },
  IN_APPEAL: { rotulo: "Em recurso na Meta", tom: "atencao" },
  REJECTED: { rotulo: "Recusado pela Meta: ajuste o texto e envie de novo", tom: "erro" },
  PAUSED: { rotulo: "Pausado pela Meta", tom: "erro" },
  DISABLED: { rotulo: "Desativado pela Meta", tom: "erro" },
};

const ERROS: Record<string, string> = {
  sem_acesso: "Só administradores podem mudar o follow-up.",
  so_zernio: "A aprovação de modelos funciona com o WhatsApp conectado pela Zernio.",
  sem_conexao: "Conecte o WhatsApp antes de pedir aprovação.",
  texto_vazio: "Escreva o texto antes de pedir aprovação.",
  erro_ao_gravar: "Não foi possível salvar. Tente de novo.",
};

export function CartaoFollowup() {
  const [carregado, setCarregado] = useState(false);
  const [ativo, setAtivo] = useState(false);
  const [passos, setPassos] = useState<PassoFollowup[]>([]);
  const [unidades, setUnidades] = useState<Unidade[]>([]);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [salvoOk, setSalvoOk] = useState(false);

  const aplicar = (ps: PassoFollowup[]) => {
    setPassos(ps);
    setUnidades(ps.map((p) => paraTela(p.atraso_min).unidade));
  };

  useEffect(() => {
    lerFollowup()
      .then((r) => {
        if (!r.ok) {
          setAviso(ERROS[r.erro] ?? r.erro);
          return;
        }
        setAtivo(r.ativo);
        aplicar(r.passos);
        setCarregado(true);
      })
      .catch(() => setAviso("Não foi possível carregar o follow-up."));
  }, []);

  const mudar = (i: number, campo: Partial<PassoFollowup>) => {
    setSalvoOk(false);
    setPassos((ps) => ps.map((p, j) => (j === i ? { ...p, ...campo } : p)));
  };

  const salvar = async () => {
    setOcupado("salvar");
    setAviso(null);
    try {
      const r = await salvarFollowup({ data: { ativo, passos: passos.map(({ atraso_min, texto }) => ({ atraso_min, texto })) } });
      if (!r.ok) setAviso(ERROS[r.erro] ?? r.erro);
      else {
        aplicar(r.passos);
        setSalvoOk(true);
      }
    } catch {
      setAviso("Confira os intervalos (mínimo de 30 minutos) e tente de novo.");
    } finally {
      setOcupado(null);
    }
  };

  const aprovar = async (i: number) => {
    setOcupado(`aprovar-${i}`);
    setAviso(null);
    try {
      const r = await pedirAprovacaoFollowup({ data: { indice: i } });
      if (!r.ok) setAviso(ERROS[r.erro] ?? `A Meta não aceitou o pedido: ${r.erro}`);
      else aplicar(r.passos);
    } catch {
      setAviso("Não foi possível enviar para aprovação.");
    } finally {
      setOcupado(null);
    }
  };

  const atualizar = async () => {
    setOcupado("status");
    setAviso(null);
    try {
      const r = await atualizarStatusFollowup();
      if (!r.ok) setAviso(ERROS[r.erro] ?? r.erro);
      else aplicar(r.passos);
    } catch {
      setAviso("Não foi possível atualizar os status.");
    } finally {
      setOcupado(null);
    }
  };

  return (
    <section className={s.cartao} aria-labelledby="cfg-h-followup">
      <div className={s.topo}>
        <h3 id="cfg-h-followup" className={s.titulo}>
          Follow-up automático
        </h3>
        {carregado && (
          <label className={s.chave}>
            <input
              type="checkbox"
              checked={ativo}
              onChange={(e) => {
                setAtivo(e.target.checked);
                setSalvoOk(false);
              }}
            />
            {ativo ? "Ligado" : "Desligado"}
          </label>
        )}
      </div>
      <p className={s.apoio}>
        Quando o lead para de responder, a Nina tenta retomar até 7 vezes, de segunda a sexta, entre 8h e 19h, variando o
        horário. Se o lead responder, a sequência recomeça do início na próxima vez. Para quando o lead pede, quando o
        negócio é ganho ou perdido, ou quando a equipe assume. Use {"{{nome}}"} para o nome do lead. Depois de 24 h sem
        resposta do lead, o WhatsApp só aceita o texto aprovado pela Meta, enviado sem mudança.
      </p>
      {carregado && (
        <ol className={s.lista}>
          {passos.map((p, i) => {
            const un = unidades[i] ?? "h";
            const { valor } = paraTela(p.atraso_min);
            const exibido = un === "d" ? p.atraso_min / 1440 : p.atraso_min / 60;
            const st = p.template_status ? STATUS[p.template_status] : null;
            return (
              <li key={i} className={s.passo}>
                <div className={s.linha}>
                  <span className={s.numero}>Tentativa {i + 1}</span>
                  <span>{i === 0 ? "depois da última mensagem da Nina:" : "depois da anterior:"}</span>
                  <input
                    className={s.campo}
                    type="number"
                    min={un === "d" ? 1 : 0.5}
                    step={un === "d" ? 1 : 0.5}
                    aria-label={`Intervalo da tentativa ${i + 1}`}
                    value={Number.isFinite(exibido) ? Math.round(exibido * 10) / 10 : valor}
                    onChange={(e) => {
                      const n = Number(e.target.value);
                      if (Number.isFinite(n)) mudar(i, { atraso_min: Math.round(n * (un === "d" ? 1440 : 60)) });
                    }}
                  />
                  <select
                    className={s.unidade}
                    aria-label={`Unidade da tentativa ${i + 1}`}
                    value={un}
                    onChange={(e) => setUnidades((us) => us.map((u, j) => (j === i ? (e.target.value as Unidade) : u)))}
                  >
                    <option value="h">horas</option>
                    <option value="d">dias</option>
                  </select>
                </div>
                <textarea
                  className={s.texto}
                  aria-label={`Texto-base da tentativa ${i + 1}`}
                  value={p.texto}
                  maxLength={1000}
                  onChange={(e) => mudar(i, { texto: e.target.value })}
                />
                <div className={s.linha}>
                  <span className={s.status} data-tom={st?.tom ?? ""}>
                    {st ? st.rotulo : p.template_nome ? p.template_status ?? "Sem status" : "Ainda sem aprovação da Meta"}
                  </span>
                  <Botao
                    variante="suave"
                    tamanho="compacto"
                    carregando={ocupado === `aprovar-${i}`}
                    disabled={ocupado !== null}
                    onClick={() => aprovar(i)}
                  >
                    Enviar para aprovação da Meta
                  </Botao>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      {aviso && <p className={s.aviso} role="alert">{aviso}</p>}
      {carregado && (
        <div className={s.acoes}>
          <Botao variante="contorno" tamanho="compacto" carregando={ocupado === "status"} disabled={ocupado !== null} onClick={atualizar}>
            Atualizar status da Meta
          </Botao>
          <Botao variante="principal" tamanho="compacto" carregando={ocupado === "salvar"} disabled={ocupado !== null} onClick={salvar}>
            {salvoOk ? "Salvo" : "Salvar follow-up"}
          </Botao>
        </div>
      )}
    </section>
  );
}
