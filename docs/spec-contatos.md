# Spec + plano: tela de Contatos (31/10/2026)

Front primeiro, com os dados de exemplo (ver `docs/spec-telas-plataforma.md`). Protótipo de referência: `docs/mockups/plataforma/Contatos-4.dc.html` (o "Contatos 4 · Fiel ao layout"), com as mudanças abaixo. Onde o protótipo e esta spec divergem, vale a spec.

## Decisões do Davi (30/10/2026)

1. **Duas telas na mesma área.** A lista de contatos é uma tabela. Clicar na linha abre o perfil, que é o do Contatos 4. No perfil não existe a coluna azul com os outros contatos: ele ocupa a área inteira e volta para a tabela por "← Contatos".
2. **Aba Resumo:** o resumo da Nina, os fatos que ela anotou e os últimos acontecimentos. A conversa aparece só na aba Conversa.
3. **Coluna da direita:** sai o cartão "O que a Nina descobriu". O "Quem atende" fica menor, e o "Ao vivo" vira uma bolinha no canto de cima. O "Próximo passo" (sugestão da Nina) fica.
4. **Cabeçalho:** as ações (Abrir no Chat, Ver no Kanban, Mover para, Editar, Apagar) ficam menores, e as bolinhas ficam todas no mesmo tom.
5. **Menos poluído:** nenhum cartão ou contêiner com fundo colorido. A cor fica só em detalhe pequeno (a bolinha da etapa, a bolinha de ao vivo, um ícone).
6. **Fatos da Nina** (interesse, orçamento, prazo, quem decide): ficam no Resumo, em lista simples (o nome do fato e o valor). O banco ainda não guarda: ver "Fica para quando ligarmos ao banco".
7. **Próximo passo:** escrito pela Nina, contato a contato, como no 4. O banco ainda não guarda.
8. **Contadores:** uma fileira de abas acima da tabela, só texto e número: Todos, Precisam de você, Novos hoje, Com a Nina, Comigo. Clicar filtra. "Novos hoje" = 1ª mensagem hoje, no horário de São Paulo. "Precisam de você" = esperando uma pessoa, inclusive quando a Nina saiu por falha (`estaAguardando`).
9. **Colunas da tabela:** Contato (nome e, embaixo, a empresa), Etapa, Quem atende, Última mensagem, Entrou em. Telefone e e-mail ficam no perfil. Clicar no título de uma coluna ordena por ela.
10. **Regras que já valiam:** só o admin apaga, com confirmação, e isso leva a conversa e as mídias, com registro na auditoria; o custo de IA aparece em US$ e só para o admin; o atendente move o lead para qualquer etapa; responder tira a Nina; nenhum número de negócio inventado; o "Simular" e o "Sem contatos" do protótipo ficam fora.
11. **Decisões de 30/10 de outras telas que valem aqui** (`docs/spec-telas-plataforma.md`, "Topo sem o modo exemplo e Kanban", e `docs/plano-chat-rodada-2.md`): o topo não tem mais o selo "Exemplo" nem o "Ver como", e o exemplo fica sempre como admin. As regras do atendente continuam no código e nos testes, para quando o papel vier da conta. Contatos ocupa a largura toda desde 31/10 (decisão 12). Ao assumir ou devolver, não há aviso flutuante: a conversa mostra a linha "Você assumiu a conversa · 18:52", como no Chat.

12. **Ajustes de 31/10, depois do commit 2f3eff1:**
    - **Largura toda:** a tabela e o perfil ocupam a largura inteira ao lado do menu, como o Chat e o Kanban ("a página não tá ocupando o tamanho total"). A regra é da casca (`Plataforma.module.css`, aplicada pela sessão das telas).
    - **Ações à direita do nome:** a partir de 1280 px, as 5 ações do cabeçalho ficam no espaço vazio à direita do nome, numa linha, e o resto do perfil sobe. Abaixo de 1280 px, ficam embaixo do nome, como antes. Com as ações ao lado, nome longo quebra em até 2 linhas antes de cortar.
    - **Sem âncora na Conversa:** abrir a aba Conversa não rola a página. O cartão da conversa ocupa o que sobra da janela abaixo dele (mínimo de 240 px; no celular, 220 px e acima da bolinha da Nina), e o "Ver na conversa" rola só a lista de mensagens. No celular e em janela baixa, a conversa mostra poucas mensagens de cada vez; num celular baixo, é preciso rolar a página para chegar à caixa de escrever.

## Premissas

- **Endereço:** `/app/contatos` mostra a tabela, e `/app/contatos?contato=<id>` mostra o perfil. "← Contatos" e o voltar do navegador levam de volta à tabela com a busca, os filtros, a ordem e a rolagem como estavam, e o foco volta para a linha do contato. Um id que não existe (contato apagado) mostra a tabela, sem erro.
- **Larguras:** a tabela tem 5 colunas a partir de 1024 px; abaixo disso, vira lista, com cada contato em 2 linhas (nome e hora; empresa, etapa e quem atende). A coluna da direita do perfil fica ao lado a partir de 1200 px; abaixo disso, os cartões dela vão para o alto da aba Resumo. No celular, o perfil ocupa a tela.
- **Filtro:** a busca acha por nome, telefone (com ou sem máscara), empresa e e-mail, sem diferenciar acento nem maiúscula. O menu do filtro tem Etapa (várias) e Entrou em (qualquer data, hoje, últimos 7 dias, últimos 30 dias). "Quem atende" já está nas abas de contador.
- **Ordem padrão:** pela última mensagem, a mais nova primeiro. Contato ordena de A a Z, Etapa pela ordem do funil, as datas da mais nova para a mais antiga; clicar de novo inverte.
- **Aba Conversa:** usa as peças do Chat (`comum/Bolha`, `comum/CaixaEscrever`, `comum/EventoConversa`) e segue o comportamento atual do Chat (`chat/Conversa.tsx` e `docs/plano-chat-rodada-2.md`): as mesmas regras de assumir, devolver, sem conexão e janela de 24 h; a faixa sobre a caixa só com outra pessoa atendendo ou com a Nina parada por falha; nos outros casos, o aviso vira o texto da caixa vazia. No alto da aba, uma linha curta diz quem atende e traz a ação (Assumir, Assumir de <nome> ou Devolver para a Nina). O cartão "Quem atende" da direita não tem botão. Abrir a aba marca a conversa como lida. "Ver na conversa" abre a aba, rola até a mensagem e a destaca.
- **Editar:** abre a aba Ficha com nome, e-mail, empresa e observações editáveis. O e-mail é conferido como no Chat ("Esse e-mail parece incompleto. Confira e salve de novo."). O telefone e o nome no WhatsApp não se editam: vêm do WhatsApp.
- **Observações da equipe:** ficam na aba Ficha, junto com os outros dados editáveis.
- **Apagar:** o diálogo do 4, sem a caixa rosa. O foco começa em "Cancelar". Depois de apagar, a tela volta à tabela e avisa "Contato apagado: <nome>".
- **Abrir no Chat e Ver no Kanban:** levam a `/app/chat?conversa=<id da conversa>` e `/app/kanban?contato=<id do contato>`.
  - O Chat já aceita o parâmetro (rota com `validarBuscaChat`, feita pela sessão do Chat em 30/10). Use `navigate({ to: "/app/chat", search: { conversa: id } })`. Isso faz o commit dos Contatos depender do commit da rodada 2 do Chat.
  - O Kanban também já aceita o parâmetro, com o OK do Davi (rota com `validateSearch` em `kanban/endereco.ts`, feita pela sessão do Kanban em 30/10). Use `navigate({ to: "/app/kanban", search: { contato: id } })`. O commit dos Contatos também depende do commit dessa mudança do Kanban.
- **Fatos e próximo passo no exemplo:** a tela lê os campos extras `fatosNina` e `proximoPasso` do contato, se existirem. Os dados vêm de um patch para `exemplo/` que esta sessão prepara e a sessão das telas aplica (a fundação é dela).
- **Arquivos:** só `src/features/plataforma/contatos/**`, `src/routes/app/contatos.tsx` e `src/test/t4-contatos*.test.ts(x)`. As peças de `comum/`, `exemplo/` e `papel.tsx` são lidas, nunca editadas.

## Fica para quando ligarmos ao banco

- **Fatos e próximo passo:** uma coluna nova em `contatos` (proposta: `anotacoes_nina jsonb`, com `fatos: [{rotulo, valor, mensagem_id}]` e `proximo_passo: {titulo, texto}`). Também falta `nina_atualizar_contato` aceitar a chave e a Nina preenchê-la junto com o resumo.
- **Identificadores técnicos** (tabela `contato_identificadores`) na aba Ficha: o exemplo não tem esse dado.
- **Tabela grande:** paginação ou carregamento aos poucos, porque o banco devolve no máximo 1.000 linhas por consulta.
- **Data do resumo** ("Atualizado hoje, 10:16"): depende de `resumo_nina_em`, já listado na spec das telas.
- **Contato sem conversa:** não acontece no exemplo (todo lead tem conversa). Hoje ele aparece como "A Nina" na coluna Quem atende e não entra na aba "Com a Nina"; decidir com o Davi quando o banco puder ter esse caso.

## Contratos

`contatos/tipos.ts` (só tipos):

```ts
export type AbaPerfil = "resumo" | "conversa" | "linha" | "midias" | "ficha";
export type RecorteTabela = "todos" | "precisam" | "novos_hoje" | "com_nina" | "comigo";
export type ColunaOrdem = "contato" | "etapa" | "ultima" | "entrada";
export type PeriodoEntrada = "qualquer" | "hoje" | "7" | "30";
export interface OrdemTabela { coluna: ColunaOrdem; direcao: "asc" | "desc" }
export interface FiltrosTabela {
  busca: string; recorte: RecorteTabela; etapaIds: readonly string[]; // vazio = todas
  entrada: PeriodoEntrada; ordem: OrdemTabela;
}
export type Contadores = Record<RecorteTabela, number>;
export interface QuemAtende {
  tipo: SituacaoConversa;           // de exemplo/regras: nina | aguardando | falha | membro | celular
  nome: string;                     // "A Nina", "Você", "Marina", "Esperando a equipe", "Celular da empresa"
  membroId: string | null;
  esperaDesde: string | null;       // aguardando_humano_desde
  aoVivo: boolean;                  // ninaAtivaAgora
}
export interface LinhaTabela {
  contatoId: string; conversaId: string | null; nome: string; empresa: string | null;
  etapa: Pick<Etapa, "id" | "chave" | "nome" | "cor" | "ordem" | "tipo">; quem: QuemAtende;
  ultimaMensagemEm: string | null; entrouEm: string; // primeira_mensagem_em ?? criado_em
}
export type GrupoAcontecimento = "etapas" | "atendimento" | "mensagens";
export interface Acontecimento {
  id: string;
  tipo: "criado" | "primeira_mensagem" | "etapa" | "passou" | "assumiu" | "devolveu" | "celular" | "midia";
  grupo: GrupoAcontecimento; em: string; titulo: string; descricao: string | null;
  quem: { tipo: "nina" | "membro" | "sistema" | "lead" | "celular"; nome: string };
  etapaId: string | null; mensagemId: string | null;
}
export interface MidiaDoContato {
  mensagemId: string; tipo: TipoMensagem; nome: string; autor: string; em: string;
  duracaoS: number | null; tamanho: number | null; transcricao: string | null;
}
export interface FatoNina { rotulo: string; valor: string; mensagemId?: string | null | undefined }
export interface ProximoPasso { titulo: string; texto: string }
export interface PropsAba {
  contatoId: string; agora: number;
  irParaAba(aba: AbaPerfil): void;
  verNaConversa(mensagemId: string): void;
  avisar(texto: string): void;
}
```

`contatos/dados.ts` (funções puras; `agora` sempre vem de fora; nunca lançam):

```ts
export const FILTROS_INICIAIS: FiltrosTabela;
export function normalizarBusca(texto: string): string;
export function quemAtende(estado: EstadoExemplo, conversa: Conversa | undefined, agora: Instante): QuemAtende;
export function contadores(estado: EstadoExemplo, agora: Instante): Contadores;
export function linhasDaTabela(estado: EstadoExemplo, filtros: FiltrosTabela, agora: Instante): LinhaTabela[];
export function acontecimentos(estado: EstadoExemplo, contatoId: string): Acontecimento[];           // do mais antigo ao mais novo
export function ultimosAcontecimentos(estado: EstadoExemplo, contatoId: string, n?: number): Acontecimento[]; // 5, do mais novo
export function midiasDoContato(estado: EstadoExemplo, contatoId: string): MidiaDoContato[];          // da mais antiga à mais nova
export function fatosDoContato(contato: Contato): readonly FatoNina[];       // [] sem o extra
export function proximoPassoDoContato(contato: Contato): ProximoPasso | null; // null sem o extra
```

Componentes (props finais; os corpos são da construção):

```ts
TelaContatos(p: { contatoId: string | null; irPara(contatoId: string | null, opcoes?: { substituir?: boolean }): void })
  // substituir = trocar o endereço sem criar passo no voltar (id inexistente e contato apagado)
  // a rota (src/routes/app/contatos.tsx) lê ?contato= e navega; a tela guarda filtros, rolagem e o aviso (role=status)
TabelaContatos(p: { filtros: FiltrosTabela; aoMudarFiltros(f: FiltrosTabela): void;
  aoAbrir(contatoId: string): void; agora: number; focoContatoId: string | null })
PerfilContato(p: { contatoId: string; agora: number; aoVoltar(): void; aoApagado(nome: string): void;
  avisar(texto: string): void })
AbaResumo(p: PropsAba)   AbaLinha(p: PropsAba)   AbaMidias(p: PropsAba)
AbaFicha(p: PropsAba & { editando: boolean; aoEditar(editando: boolean): void })
AbaConversa(p: PropsAba & { mensagemAlvo: string | null; focarCaixa: boolean })
```

## Tasks

| # | Etapa | O quê | Arquivos | Critério de aceite (sim ou não) |
|---|---|---|---|---|
| F1 | Fundação | Tipos, funções puras, peças pequenas comuns da tela (bolinha da etapa, texto de quem atende, estado vazio) | `contatos/tipos.ts`, `dados.ts`, `pecas.tsx`, `pecas.module.css`, `t4-contatos-dados.test.ts` | Testes com `agora` fixo cobrem: virada do dia em São Paulo (1ª mensagem 23:59 e 00:01 de -03:00), busca por telefone com máscara e sem acento, as 4 contagens batendo com `estaAguardando`/`modo`/`responsavel_id`, as ordens nos dois sentidos, a linha do tempo da Juliana na ordem certa, `fatosDoContato` sem o extra = `[]`; `tsc` sem erro |
| F2 | Fundação | A tela que troca tabela e perfil pelo endereço, a rota com `validateSearch`, e as 7 peças da construção com as props finais e corpo mínimo | `contatos/TelaContatos.tsx`, `TelaContatos.module.css`, `ids.ts`, `index.ts`, `Tabela.tsx`, `Perfil.tsx`, `AbaResumo.tsx`, `AbaLinha.tsx`, `AbaMidias.tsx`, `AbaFicha.tsx`, `AbaConversa.tsx`, `src/routes/app/contatos.tsx`, `t4-contatos-tela.test.tsx` | Teste: `/app/contatos` mostra o h1 "Contatos" com o id da área; abrir um contato põe `?contato=` e mostra o nome; voltar devolve a busca digitada e o foco na linha; id inexistente mostra a tabela; `tsc` sem erro |
| F3 | Fundação | O patch dos fatos e do próximo passo para `exemplo/`, a ser aplicado pela sessão das telas | Arquivo no scratchpad; testado numa worktree temporária | Na worktree, com o patch, `tsc` e os testes `t0-*` passam; cada `mensagemId` existe; pelo menos um lead novo fica sem fatos e sem próximo passo |
| C1 | Construção | A tabela: abas de contador, busca, filtro, colunas ordenáveis (`aria-sort`), linha clicável pelo botão do nome, os 2 vazios, a lista abaixo de 1024 px | `contatos/Tabela.tsx`, `Tabela.module.css`, `t4-contatos-tabela.test.tsx` | Testes: cada aba filtra e mostra o número; busca "90000-0007" e "clinica" acham; ordenar inverte; vazio com "Limpar busca e filtros"; Enter no nome abre; `tsc` sem erro |
| C2 | Construção | O perfil: "← Contatos", cabeçalho, as 5 ações (Mover com as 6 etapas e a atual marcada; Apagar só para o admin, com o diálogo), a barra de abas, a coluna da direita (Quem atende com bolinha ao vivo, custo só do admin, Próximo passo) | `contatos/Perfil.tsx`, `Perfil.module.css`, `DialogoApagar.tsx`, `t4-contatos-perfil.test.tsx` | Testes: atendente não vê Apagar nem custo; mover muda a etapa e avisa; apagar pede confirmação, some da tabela e grava na auditoria; bolinha de ao vivo só com `ninaAtivaAgora`; "Responder" abre a Conversa; `tsc` sem erro |
| C3 | Construção | Abas Resumo e Linha do tempo | `contatos/AbaResumo.tsx`, `AbaLinha.tsx`, `Abas.module.css`, `t4-contatos-resumo.test.tsx` | Testes: resumo com "Ler o resumo inteiro"; fatos em lista; 5 últimos acontecimentos; os 4 filtros da linha do tempo; vazio por filtro; "Ver na conversa" chama `verNaConversa` com o id certo; `tsc` sem erro |
| C4 | Construção | Abas Mídias e Ficha (edição com Salvar e Cancelar) | `contatos/AbaMidias.tsx`, `AbaFicha.tsx`, `Ficha.module.css`, `t4-contatos-ficha.test.tsx` | Testes: as 5 formas de mídia; vazio; editar salva pelo `editarContato`, e-mail inválido não salva e mostra o aviso; observação salva; `tsc` sem erro |
| C5 | Construção | Aba Conversa | `contatos/AbaConversa.tsx`, `AbaConversa.module.css`, `t4-contatos-conversa.test.tsx` | Testes: as 4 origens; enviar com a Nina atendendo assume e mostra a linha "Você assumiu a conversa" (sem aviso flutuante); "Assumir de Marina"; "Devolver para a Nina"; sem conexão bloqueia a caixa; abrir marca como lida; `mensagemAlvo` destaca a mensagem; `tsc` sem erro |

## Execução

1. **Fundação em paralelo:** F1 e F3. A F2 vem logo depois da F1, porque usa os tipos dela. Depois, 1 revisor lê o diff da fundação contra estes contratos.
2. **Fundação aplicada:** a sessão principal manda o patch da F3 à sessão das telas, junto com o aviso dos testes `c5-plataforma` que deixam de valer (Contatos sai da lista das áreas vazias).
3. **Construção em paralelo:** C1 a C5. Cada task tem arquivos próprios, e nenhuma mexe nos arquivos da fundação. Se precisar de uma função nova de leitura, ela fica no próprio arquivo da task.
4. **Prints:** a sessão principal sobe o vite em 127.0.0.1:4175 (com o OK do Davi) e tira prints de app × protótipo em 1440 e 390 px (e 1280 e 1024 para as faixas), como admin, que é o único papel do exemplo. A visão do atendente fica coberta pelos testes.
5. **Revisão final:** 1 revisor de front (com os prints e o diff), depois 1 corretor, depois a conferência só do que foi corrigido. No máximo 2 rodadas.
6. **Entrega:** suíte inteira e `tsc`; o Davi aprova pelos prints; a lista de caminhos, a mensagem do commit e os resultados vão para a sessão das telas, que commita.
