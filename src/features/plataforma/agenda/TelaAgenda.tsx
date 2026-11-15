import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { CalendarPlus, ChevronLeft, ChevronRight, ExternalLink, MessageCircle, Video } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { Aviso, Botao } from "@/components/subido";
import { type Classes } from "@/components/subido/cx";
import {
  cancelarReuniao,
  criarReuniao,
  listarAgenda,
  mudarReuniao,
  type ItemAgenda,
  type LeadDaReuniao,
  type ResultadoAcao,
} from "@/features/agenda/agenda.functions";
import { dataLocal, foraDoExpediente, isoLocal, segundaDaSemana, somarDias } from "@/features/agenda/regras";
import { supabase } from "@/integrations/supabase/client";

import { VistaArea } from "../AreaVazia";
import { useDados } from "../dados";
import { usePapel } from "../papel";
import estilos from "./TelaAgenda.module.css";

const s = estilos as Classes<
  | "barra" | "nav" | "mes" | "grade" | "dia" | "diaHoje" | "diaCab" | "lista" | "ocupado" | "reuniao"
  | "hora" | "titulo" | "lead" | "leadLinha" | "resumo" | "acoes" | "livres" | "livre" | "vazio"
  | "veu" | "dialogo" | "campo" | "rotulo" | "opcoes" | "opcao" | "opcaoAtiva" | "linhaBotoes" | "texto" | "nota"
>;

const FMT_HORA = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });
const FMT_DIA = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "long", day: "2-digit", month: "long" });
const FMT_DIA_CURTO = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "long", day: "2-digit", month: "2-digit" });
const FMT_MES = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", month: "long", year: "numeric" });
const hora = (iso: string) => FMT_HORA.format(new Date(iso));
const meioDia = (d: string) => new Date(`${d}T12:00:00-03:00`);

const ERROS: Record<string, string> = {
  sem_acesso: "Só administradores veem a agenda.",
  agenda_nao_conectada: "O Google Agenda não está conectado.",
  agenda_indisponivel: "Não conseguimos falar com o Google Agenda agora. Nenhum horário foi considerado livre. Tente de novo em instantes.",
  invalido: "Confira a data e o horário.",
  nao_e_reuniao_de_lead: "Só dá para mexer em reuniões com leads.",
};

type Aviso = { lead: LeadDaReuniao; texto: string } | null;
type Edicao = { tipo: "criar"; data: string; hora: string } | { tipo: "mudar"; item: Extract<ItemAgenda, { tipo: "reuniao" }> } | null;

function mesesDoFiltro(hoje: string): { rotulo: string; segunda: string }[] {
  const [a, m] = hoje.split("-").map(Number) as [number, number];
  return [-1, 0, 1, 2, 3].map((d) => {
    const dt = new Date(Date.UTC(a, m - 1 + d, 1));
    const primeiro = dt.toISOString().slice(0, 10);
    return { rotulo: FMT_MES.format(dt), segunda: segundaDaSemana(primeiro) };
  });
}

export function TelaAgenda() {
  const papel = usePapel();
  const hoje = dataLocal(Date.now());
  const [segunda, setSegunda] = useState(() => segundaDaSemana(hoje));
  const ate = somarDias(segunda, 7);
  const listar = useServerFn(listarAgenda);
  const qc = useQueryClient();
  const chave = ["agenda", segunda];
  const q = useQuery({ queryKey: chave, queryFn: () => listar({ data: { de: segunda, ate } }), enabled: papel === "admin" });
  const [edicao, setEdicao] = useState<Edicao>(null);
  const [aviso, setAviso] = useState<Aviso>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const cancelar = useServerFn(cancelarReuniao);

  const dias = useMemo(() => Array.from({ length: 7 }, (_, i) => somarDias(segunda, i)), [segunda]);
  const r = q.data;

  const depois = (res: ResultadoAcao, lead: LeadDaReuniao, verbo: "marcada" | "remarcada" | "cancelada") => {
    if (!res.ok) {
      setMsg(ERROS[res.erro] ?? "Não deu certo.");
      return;
    }
    void qc.invalidateQueries({ queryKey: ["agenda"] });
    const quando = `${FMT_DIA_CURTO.format(new Date(res.inicio))} às ${hora(res.inicio)}`;
    const nome = lead.nome.split(" ")[0];
    const texto =
      verbo === "cancelada"
        ? `Oi, ${nome}! Precisei cancelar a nossa reunião de ${quando}. Podemos combinar outro horário?`
        : `Oi, ${nome}! Sua reunião está ${verbo} para ${quando}.${res.link ? ` O link para entrar é ${res.link}` : ""}`;
    setMsg(`Reunião ${verbo}.${res.foraDoExpediente && verbo !== "cancelada" ? " Atenção: fica fora do horário de atendimento (seg a sex, 9h às 19h)." : ""}`);
    if (lead.conversaId) setAviso({ lead, texto });
  };

  if (papel !== "admin") {
    return (
      <VistaArea area="agenda">
        <Aviso tom="info">Só administradores veem a agenda.</Aviso>
      </VistaArea>
    );
  }

  return (
    <VistaArea area="agenda">
      <div className={s.barra}>
        <div className={s.nav}>
          <Botao variante="contorno" tamanho="compacto" icone={<ChevronLeft size={16} />} onClick={() => setSegunda(somarDias(segunda, -7))}>
            Semana anterior
          </Botao>
          <Botao variante="suave" tamanho="compacto" onClick={() => setSegunda(segundaDaSemana(hoje))}>
            Hoje
          </Botao>
          <Botao variante="contorno" tamanho="compacto" iconeDepois={<ChevronRight size={16} />} onClick={() => setSegunda(somarDias(segunda, 7))}>
            Próxima semana
          </Botao>
          <select
            aria-label="Ir para o mês"
            className={s.mes}
            value=""
            onChange={(e) => e.target.value && setSegunda(e.target.value)}
          >
            <option value="">Ir para o mês…</option>
            {mesesDoFiltro(hoje).map((m) => (
              <option key={m.segunda} value={m.segunda}>
                {m.rotulo}
              </option>
            ))}
          </select>
        </div>
        <Botao icone={<CalendarPlus size={16} />} onClick={() => setEdicao({ tipo: "criar", data: hoje < segunda ? segunda : hoje, hora: "10:00" })}>
          Nova reunião
        </Botao>
      </div>
      <p className={s.nota}>
        {FMT_DIA.format(meioDia(segunda))} a {FMT_DIA.format(meioDia(somarDias(segunda, 6)))}. Compromissos que não são com leads aparecem só como "Ocupado".
      </p>
      {msg && (
        <Aviso tom="info">
          {msg}{" "}
          <button type="button" className={s.texto} onClick={() => setMsg(null)}>
            Fechar
          </button>
        </Aviso>
      )}

      {q.isLoading && <p className={s.nota}>Carregando a agenda…</p>}
      {q.isError && <Aviso tom="erro">{ERROS["agenda_indisponivel"]}</Aviso>}
      {r && !r.ok && <Aviso tom="erro">{ERROS[r.erro] ?? "Não foi possível carregar a agenda."}</Aviso>}

      {r?.ok && (
        <div className={s.grade}>
          {dias.map((d) => {
            const itens = r.itens.filter((i) => dataLocal(Date.parse(i.inicio)) === d || (i.tipo === "ocupado" && i.diaInteiro && i.inicio <= `${d}T23` && i.fim > `${d}T03`));
            const livres = r.livres.filter((l) => dataLocal(Date.parse(l.inicio)) === d);
            return (
              <section key={d} className={d === hoje ? `${s.dia} ${s.diaHoje}` : s.dia} aria-label={FMT_DIA.format(meioDia(d))}>
                <h2 className={s.diaCab}>
                  {FMT_DIA.format(meioDia(d))}
                  {d === hoje ? " · hoje" : ""}
                </h2>
                <div className={s.lista}>
                  {itens.length === 0 && <p className={s.vazio}>Nenhum compromisso.</p>}
                  {itens.map((i, n) =>
                    i.tipo === "ocupado" ? (
                      <div key={n} className={s.ocupado}>
                        <span className={s.hora}>{i.diaInteiro ? "Dia inteiro" : `${hora(i.inicio)}–${hora(i.fim)}`}</span> Ocupado
                      </div>
                    ) : (
                      <CartaoReuniao
                        key={i.id}
                        item={i}
                        onMudar={() => setEdicao({ tipo: "mudar", item: i })}
                        onCancelar={async () => {
                          if (!window.confirm(`Cancelar a reunião com ${i.lead.nome}? O Google avisa os convidados por e-mail.`)) return;
                          depois(await cancelar({ data: { eventoId: i.id } }), i.lead, "cancelada");
                        }}
                      />
                    ),
                  )}
                </div>
                {livres.length > 0 && (
                  <div className={s.livres}>
                    <span className={s.rotulo}>Livres (60 min)</span>
                    {livres.map((l) => (
                      <button
                        key={l.inicio}
                        type="button"
                        className={s.livre}
                        onClick={() => setEdicao({ tipo: "criar", data: d, hora: hora(l.inicio) })}
                        title="Marcar reunião neste horário"
                      >
                        {hora(l.inicio)}
                      </button>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {edicao && (
        <DialogoReuniao
          edicao={edicao}
          onFechar={() => setEdicao(null)}
          onFeito={(res, lead) => {
            setEdicao(null);
            depois(res, lead, edicao.tipo === "criar" ? "marcada" : "remarcada");
          }}
        />
      )}
      {aviso && <DialogoAviso aviso={aviso} onFechar={() => setAviso(null)} onEnviado={(t) => { setAviso(null); setMsg(t); }} />}
    </VistaArea>
  );
}

function CartaoReuniao({
  item,
  onMudar,
  onCancelar,
}: {
  item: Extract<ItemAgenda, { tipo: "reuniao" }>;
  onMudar: () => void;
  onCancelar: () => void;
}) {
  const l = item.lead;
  return (
    <article className={s.reuniao}>
      <div className={s.hora}>
        {hora(item.inicio)}–{hora(item.fim)}
      </div>
      <h3 className={s.titulo}>{item.titulo}</h3>
      {item.link ? (
        <a href={item.link} target="_blank" rel="noreferrer" className={s.texto}>
          <Video size={14} aria-hidden /> Entrar na reunião
        </a>
      ) : (
        <span className={s.nota}>Sem link de reunião</span>
      )}
      <div className={s.lead}>
        <strong>{l.nome}</strong>
        {l.empresa && <span className={s.leadLinha}>{l.empresa}</span>}
        {l.etapa && <span className={s.leadLinha}>Etapa: {l.etapa}</span>}
        {l.telefone && <span className={s.leadLinha}>WhatsApp: {l.telefone}</span>}
        {l.email && <span className={s.leadLinha}>{l.email}</span>}
        {l.ultimaMensagemEm && (
          <span className={s.leadLinha}>Última mensagem: {FMT_DIA_CURTO.format(new Date(l.ultimaMensagemEm))}</span>
        )}
        {l.resumo && <p className={s.resumo}>{l.resumo}</p>}
      </div>
      <div className={s.acoes}>
        {l.conversaId && (
          <Link to="/app/chat" search={{ conversa: l.conversaId }} className={s.texto}>
            <MessageCircle size={14} aria-hidden /> Abrir conversa
          </Link>
        )}
        {item.abrirNoGoogle && (
          <a href={item.abrirNoGoogle} target="_blank" rel="noreferrer" className={s.texto}>
            <ExternalLink size={14} aria-hidden /> Google Agenda
          </a>
        )}
        <Botao variante="contorno" tamanho="compacto" onClick={onMudar}>
          Mudar horário
        </Botao>
        <Botao variante="perigo" tamanho="compacto" onClick={onCancelar}>
          Cancelar
        </Botao>
      </div>
    </article>
  );
}

type LeadBusca = { id: string; nome: string; telefone: string | null; email: string | null };

function DialogoReuniao({
  edicao,
  onFechar,
  onFeito,
}: {
  edicao: NonNullable<Edicao>;
  onFechar: () => void;
  onFeito: (r: ResultadoAcao, lead: LeadDaReuniao) => void;
}) {
  const criar = useServerFn(criarReuniao);
  const mudar = useServerFn(mudarReuniao);
  const inicial = edicao.tipo === "criar" ? edicao : { data: dataLocal(Date.parse(edicao.item.inicio)), hora: hora(edicao.item.inicio) };
  const [data, setData] = useState(inicial.data);
  const [horaSel, setHora] = useState(inicial.hora);
  const [titulo, setTitulo] = useState("");
  const [busca, setBusca] = useState("");
  const [opcoes, setOpcoes] = useState<LeadBusca[]>([]);
  const [lead, setLead] = useState<LeadBusca | null>(null);
  const [email, setEmail] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (edicao.tipo !== "criar") return;
    const termo = busca.trim().replace(/[%,()]/g, "");
    const t = setTimeout(async () => {
      let consulta = supabase.from("contatos").select("id, nome, nome_whatsapp, telefone, email").order("atualizado_em", { ascending: false }).limit(8);
      if (termo) consulta = consulta.or(`nome.ilike.%${termo}%,nome_whatsapp.ilike.%${termo}%,telefone.ilike.%${termo}%,email.ilike.%${termo}%`);
      const { data: linhas } = await consulta;
      setOpcoes((linhas ?? []).map((c) => ({ id: c.id, nome: c.nome ?? c.nome_whatsapp ?? c.telefone ?? "Lead", telefone: c.telefone, email: c.email })));
    }, 250);
    return () => clearTimeout(t);
  }, [busca, edicao.tipo]);

  const inicioIso = /^\d{2}:\d{2}$/.test(horaSel) && data ? isoLocal(data, horaSel) : null;
  const ini = inicioIso ? Date.parse(inicioIso) : NaN;
  const fora = Number.isFinite(ini) && foraDoExpediente(ini, ini + 3600_000);

  const salvar = async () => {
    if (!inicioIso || !Number.isFinite(ini)) return setErro("Escolha a data e o horário.");
    setOcupado(true);
    setErro(null);
    try {
      if (edicao.tipo === "criar") {
        if (!lead) return setErro("Escolha o lead.");
        const r = await criar({ data: { contatoId: lead.id, inicio: inicioIso, titulo, avisarPorEmail: email } });
        onFeito(r, { ...lead, empresa: null, etapa: null, resumo: null, conversaId: null, ultimaMensagemEm: null, ...(await conversaDe(lead.id)) });
      } else {
        const r = await mudar({ data: { eventoId: edicao.item.id, inicio: inicioIso } });
        onFeito(r, edicao.item.lead);
      }
    } catch {
      setErro("Não deu certo. Tente de novo.");
    } finally {
      setOcupado(false);
    }
  };

  return (
    <div className={s.veu} onClick={onFechar}>
      <div role="dialog" aria-modal="true" aria-labelledby="dlg-reuniao" className={s.dialogo} onClick={(e) => e.stopPropagation()}>
        <h2 id="dlg-reuniao" className={s.titulo}>
          {edicao.tipo === "criar" ? "Nova reunião" : `Mudar horário · ${edicao.item.lead.nome}`}
        </h2>
        {edicao.tipo === "criar" && (
          <>
            <label className={s.campo}>
              <span className={s.rotulo}>Lead</span>
              <input value={busca} onChange={(e) => { setBusca(e.target.value); setLead(null); }} placeholder="Busque por nome, telefone ou e-mail" />
            </label>
            <div className={s.opcoes} role="listbox" aria-label="Leads">
              {opcoes.map((o) => (
                <button key={o.id} type="button" role="option" aria-selected={lead?.id === o.id} className={lead?.id === o.id ? `${s.opcao} ${s.opcaoAtiva}` : s.opcao} onClick={() => setLead(o)}>
                  {o.nome} <span className={s.nota}>{o.telefone ?? o.email ?? ""}</span>
                </button>
              ))}
            </div>
            <label className={s.campo}>
              <span className={s.rotulo}>Título (opcional)</span>
              <input value={titulo} maxLength={200} onChange={(e) => setTitulo(e.target.value)} placeholder={lead ? `Reunião com ${lead.nome}` : "Reunião com o lead"} />
            </label>
          </>
        )}
        <div className={s.linhaBotoes}>
          <label className={s.campo}>
            <span className={s.rotulo}>Data</span>
            <input type="date" value={data} onChange={(e) => setData(e.target.value)} />
          </label>
          <label className={s.campo}>
            <span className={s.rotulo}>Início (60 min)</span>
            <input type="time" step={900} value={horaSel} onChange={(e) => setHora(e.target.value)} />
          </label>
        </div>
        {edicao.tipo === "criar" && (
          <label className={s.nota}>
            <input type="checkbox" checked={email} onChange={(e) => setEmail(e.target.checked)} /> Mandar convite por e-mail
            {lead && !lead.email ? " (este lead não tem e-mail)" : ""}
          </label>
        )}
        <p className={s.nota}>Com link do Google Meet criado automaticamente.</p>
        {fora && <Aviso tom="atencao">Fora do horário de atendimento (seg a sex, 9h às 19h). Dá para marcar mesmo assim.</Aviso>}
        {erro && <Aviso tom="erro">{erro}</Aviso>}
        <div className={s.linhaBotoes}>
          <Botao variante="discreto" onClick={onFechar}>
            Voltar
          </Botao>
          <Botao onClick={salvar} disabled={ocupado}>
            {ocupado ? "Salvando…" : edicao.tipo === "criar" ? "Marcar reunião" : "Salvar horário"}
          </Botao>
        </div>
      </div>
    </div>
  );
}

async function conversaDe(contatoId: string): Promise<{ conversaId: string | null }> {
  const { data } = await supabase.from("conversas").select("id").eq("contato_id", contatoId).limit(1).maybeSingle();
  return { conversaId: data?.id ?? null };
}

function DialogoAviso({ aviso, onFechar, onEnviado }: { aviso: NonNullable<Aviso>; onFechar: () => void; onEnviado: (t: string) => void }) {
  const { acoes } = useDados();
  const [texto, setTexto] = useState(aviso.texto);
  const [enviando, setEnviando] = useState(false);
  const enviar = async () => {
    if (!aviso.lead.conversaId) return;
    setEnviando(true);
    const r = await acoes.enviarMensagem(aviso.lead.conversaId, { tipo: "texto", texto });
    setEnviando(false);
    onEnviado(r.ok ? `Aviso enviado para ${aviso.lead.nome} pelo WhatsApp.` : "O aviso pelo WhatsApp não saiu. Tente pelo Chat.");
  };
  return (
    <div className={s.veu} onClick={onFechar}>
      <div role="dialog" aria-modal="true" aria-labelledby="dlg-aviso" className={s.dialogo} onClick={(e) => e.stopPropagation()}>
        <h2 id="dlg-aviso" className={s.titulo}>
          Avisar {aviso.lead.nome} pelo WhatsApp?
        </h2>
        <p className={s.nota}>Confira a mensagem antes. Ao enviar, a conversa passa para você, como quando você escreve pelo Chat.</p>
        <textarea rows={5} value={texto} onChange={(e) => setTexto(e.target.value)} aria-label="Mensagem para o lead" />
        <div className={s.linhaBotoes}>
          <Botao variante="discreto" onClick={onFechar}>
            Agora não
          </Botao>
          <Botao onClick={enviar} disabled={enviando || !texto.trim()}>
            {enviando ? "Enviando…" : "Enviar"}
          </Botao>
        </div>
      </div>
    </div>
  );
}
