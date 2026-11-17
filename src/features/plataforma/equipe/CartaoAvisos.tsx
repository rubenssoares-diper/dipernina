import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { BellRing, Trash2 } from "lucide-react";

import { Botao, Campo } from "@/components/subido";
import { supabase } from "@/integrations/supabase/client";
import { normalizarTelefone } from "@/features/mensageria/avisos/aviso";
import { lerAviso, pedirAprovacaoAviso } from "@/features/mensageria/avisos/avisos.functions";

import { type Classes } from "@/components/subido/cx";
import estilos from "./CartaoAvisos.module.css";

const s = estilos as Classes<"cartao" | "topo" | "titulo" | "texto" | "modelo" | "lista" | "vazio" | "item" | "acoes" | "liga" | "lixo" | "form" | "botoes">;

type Numero = { id: string; nome: string; telefone: string; ativo: boolean };

const STATUS: Record<string, string> = {
  APPROVED: "Aprovado pela Meta: os avisos estão saindo.",
  PENDING: "Em análise na Meta (pode levar até 48 h). Os avisos começam quando aprovar.",
  REJECTED: "A Meta recusou o modelo. Fale com o suporte para ajustar o texto.",
};

function formatar(t: string) {
  const d = t.replace(/\D/g, "");
  if (d.length === 13) return `+${d.slice(0, 2)} ${d.slice(2, 4)} ${d.slice(4, 9)}-${d.slice(9)}`;
  return `+${d}`;
}

/** Números que recebem no WhatsApp o aviso de "lead passado para humano" (só admin). */
export function CartaoAvisos() {
  const ler = useServerFn(lerAviso);
  const pedir = useServerFn(pedirAprovacaoAviso);
  const [numeros, setNumeros] = useState<Numero[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [gateway, setGateway] = useState<string | null>(null);
  const [nome, setNome] = useState("");
  const [tel, setTel] = useState("");
  const [erro, setErro] = useState<string | undefined>();
  const [ocupado, setOcupado] = useState(false);
  const [editando, setEditando] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    const { data } = await supabase.from("avisos_equipe").select("id, nome, telefone, ativo").order("criado_em");
    setNumeros((data ?? []) as Numero[]);
    const r = await ler();
    if (r.ok) {
      setStatus(r.status);
      setGateway(r.gateway);
    }
  }, [ler]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const salvar = async () => {
    const t = normalizarTelefone(tel);
    if (!t) return setErro("Use o número com DDI e DDD, como +55 11 99999-9999.");
    setErro(undefined);
    setOcupado(true);
    const q = editando
      ? supabase.from("avisos_equipe").update({ nome: nome.trim(), telefone: t }).eq("id", editando).select("id")
      : supabase.from("avisos_equipe").insert({ nome: nome.trim(), telefone: t }).select("id");
    const { data, error } = await q;
    setOcupado(false);
    if (error || !data?.length) {
      return setErro(error?.code === "23505" ? "Esse número já está na lista." : "Não deu para salvar. Tente de novo.");
    }
    setNome("");
    setTel("");
    setEditando(null);
    void carregar();
  };

  const alternar = async (n: Numero) => {
    await supabase.from("avisos_equipe").update({ ativo: !n.ativo }).eq("id", n.id);
    void carregar();
  };

  const excluir = async (n: Numero) => {
    if (!window.confirm(`Tirar ${formatar(n.telefone)} da lista de avisos?`)) return;
    await supabase.from("avisos_equipe").delete().eq("id", n.id);
    void carregar();
  };

  const aprovar = async () => {
    setOcupado(true);
    const r = await pedir();
    setOcupado(false);
    if (r.ok) setStatus(r.status);
    else setErro(r.erro === "sem_zernio" ? "O aviso precisa do WhatsApp conectado pela Zernio." : "A Meta não aceitou o pedido agora. Tente de novo.");
  };

  return (
    <section className={s.cartao} aria-labelledby="eq-avisos-titulo">
      <div className={s.topo}>
        <BellRing size={20} aria-hidden="true" />
        <h2 id="eq-avisos-titulo" className={s.titulo}>
          Avisos no WhatsApp
        </h2>
      </div>
      <p className={s.texto}>
        Quando a Nina passar um lead para a equipe, estes números recebem uma mensagem com o link do lead e um resumo do
        que ela combinou.
      </p>

      <div className={s.modelo}>
        <span>{status ? (STATUS[status] ?? `Situação na Meta: ${status}`) : "Para os avisos chegarem sempre, a Meta precisa aprovar o modelo da mensagem."}</span>
        {status !== "APPROVED" && status !== "PENDING" ? (
          <Botao tamanho="compacto" variante="contorno" disabled={ocupado || gateway !== "zernio"} onClick={aprovar}>
            Enviar para aprovação da Meta
          </Botao>
        ) : null}
      </div>

      <ul className={s.lista}>
        {numeros.length === 0 ? <li className={s.vazio}>Nenhum número cadastrado.</li> : null}
        {numeros.map((n) => (
          <li key={n.id} className={s.item} data-inativo={n.ativo ? undefined : ""}>
            <div>
              <strong>{n.nome || "Sem nome"}</strong>
              <span>{formatar(n.telefone)}</span>
            </div>
            <div className={s.acoes}>
              <label className={s.liga}>
                <input type="checkbox" checked={n.ativo} onChange={() => void alternar(n)} /> {n.ativo ? "Recebe" : "Pausado"}
              </label>
              <Botao
                tamanho="compacto"
                variante="contorno"
                onClick={() => {
                  setEditando(n.id);
                  setNome(n.nome);
                  setTel(`+${n.telefone}`);
                }}
              >
                Editar
              </Botao>
              <button type="button" className={s.lixo} aria-label={`Excluir ${n.nome || n.telefone}`} onClick={() => void excluir(n)}>
                <Trash2 size={16} aria-hidden="true" />
              </button>
            </div>
          </li>
        ))}
      </ul>

      <div className={s.form}>
        <Campo id="eq-aviso-nome" rotulo="Nome" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Rubens" />
        <Campo
          id="eq-aviso-tel"
          rotulo="WhatsApp"
          value={tel}
          onChange={(e) => setTel(e.target.value)}
          placeholder="+55 11 99999-9999"
          inputMode="tel"
          erro={erro}
        />
        <div className={s.botoes}>
          <Botao carregando={ocupado} onClick={() => void salvar()}>
            {editando ? "Salvar" : "Adicionar número"}
          </Botao>
          {editando ? (
            <Botao
              variante="contorno"
              onClick={() => {
                setEditando(null);
                setNome("");
                setTel("");
              }}
            >
              Cancelar
            </Botao>
          ) : null}
        </div>
      </div>
    </section>
  );
}
