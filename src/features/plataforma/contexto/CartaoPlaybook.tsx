import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { Botao } from "@/components/subido";
import {
  LIMITE_PLAYBOOK,
  lerRegrasPlaybook,
  MODELO_PLAYBOOK,
  regrasParaBanco,
  type RegrasPlaybook,
} from "@/features/mensageria/ia/playbook";

import { CHAVES } from "../dados/chaves";
import { useClienteDados } from "../dados/ProvedorDados";
import { usePapel } from "../papel";
import estilos from "./CartaoPlaybook.module.css";

import { type Classes } from "@/components/subido/cx";
const s = estilos as Classes<"cartao" | "cab" | "titulo" | "ajuda" | "link" | "texto" | "regras" | "regra" | "num" | "rodape" | "msg">;

/** O Playbook de atendimento: roteiro + 3 regras, gravado como nova versão do Contexto. */
export function CartaoPlaybook() {
  const cliente = useClienteDados();
  return cliente ? <CartaoComBanco /> : null;
}

function CartaoComBanco() {
  const cliente = useClienteDados();
  const { papel } = usePapel();
  const admin = papel === "admin";
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: [...CHAVES.contexto, "playbook"],
    enabled: !!cliente,
    queryFn: async () => {
      const { data, error } = await cliente!
        .from("contexto_versoes")
        .select("id, playbook, playbook_regras")
        .order("id", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const [texto, setTexto] = useState("");
  const [regras, setRegras] = useState<RegrasPlaybook>(lerRegrasPlaybook({}));
  const [msg, setMsg] = useState("");
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (!q.data) return;
    setTexto(q.data.playbook ?? "");
    setRegras(lerRegrasPlaybook(q.data.playbook_regras));
  }, [q.data]);

  if (!cliente || q.isLoading) return null;
  const salvoTexto = q.data?.playbook ?? "";
  const salvoRegras = lerRegrasPlaybook(q.data?.playbook_regras);
  const mudou = texto !== salvoTexto || JSON.stringify(regras) !== JSON.stringify(salvoRegras);

  async function salvar() {
    if (!cliente) return;
    setSalvando(true);
    setMsg("");
    const { error } = await cliente.rpc("contexto_salvar", {
      p_base: q.data?.id ?? null,
      p_mudancas: { playbook: texto, playbook_regras: regrasParaBanco(regras) },
    } as never);
    setSalvando(false);
    if (error) {
      const m = error.message ?? "";
      setMsg(
        m.includes("contexto_mudou")
          ? "Outra pessoa mudou o Contexto agora. Recarregue a página e tente de novo."
          : m.includes("limite_tamanho")
            ? `O playbook passou de ${LIMITE_PLAYBOOK.toLocaleString("pt-BR")} letras.`
            : "Não deu para salvar. Tente de novo.",
      );
      return;
    }
    setMsg("Salvo. A Nina já segue o novo playbook.");
    await qc.invalidateQueries({ queryKey: CHAVES.contexto });
  }

  return (
    <section className={s.cartao} aria-labelledby="ctx-playbook-titulo">
      <div className={s.cab}>
        <div>
          <h2 id="ctx-playbook-titulo" className={s.titulo}>Playbook de atendimento</h2>
          <p className={s.ajuda}>
            O processo e o roteiro que a Nina segue para conduzir cada lead. Ela adapta as palavras à conversa.
          </p>
        </div>
        {admin && !texto.trim() ? (
          <button type="button" className={s.link} onClick={() => setTexto(MODELO_PLAYBOOK)}>
            Usar modelo pronto
          </button>
        ) : null}
      </div>
      <textarea
        className={s.texto}
        value={texto}
        readOnly={!admin}
        maxLength={LIMITE_PLAYBOOK}
        placeholder="Escreva ou cole aqui o seu roteiro: etapas, perguntas obrigatórias e quando avançar."
        aria-label="Playbook de atendimento"
        onChange={(e) => setTexto(e.target.value)}
      />
      <div className={s.regras}>
        <label className={s.regra}>
          Máximo de perguntas de qualificação
          <input
            type="number" min={1} max={10} className={s.num} disabled={!admin}
            value={regras.maxPerguntas}
            onChange={(e) => setRegras({ ...regras, maxPerguntas: lerRegrasPlaybook({ max_perguntas: e.target.value }).maxPerguntas })}
          />
        </label>
        <label className={s.regra}>
          Confirmações antes de propor reunião
          <input
            type="number" min={0} max={3} className={s.num} disabled={!admin}
            value={regras.confirmacoes}
            onChange={(e) => setRegras({ ...regras, confirmacoes: lerRegrasPlaybook({ confirmacoes: e.target.value }).confirmacoes })}
          />
        </label>
        <label className={s.regra}>
          <input
            type="checkbox" disabled={!admin} checked={regras.naoRepetir}
            onChange={(e) => setRegras({ ...regras, naoRepetir: e.target.checked })}
          />
          Não repetir pergunta já respondida
        </label>
      </div>
      {admin ? (
        <div className={s.rodape}>
          <Botao onClick={salvar} disabled={!mudou || salvando} carregando={salvando}>
            Salvar playbook
          </Botao>
          <span className={s.msg} aria-live="polite">{msg || (mudou ? "Não salvo" : "")}</span>
        </div>
      ) : null}
    </section>
  );
}
