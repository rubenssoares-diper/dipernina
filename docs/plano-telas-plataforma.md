# Plano: as telas escolhidas em código (30/10/2026)

As regras estão na `docs/spec-telas-plataforma.md`, e a especificação visual e de comportamento está nos protótipos escolhidos, em `docs/mockups/plataforma/`:
- `Chat-Final.dc.html`;
- `Kanban-2.dc.html`;
- `Configuracao-3.dc.html`;
- `Contatos-1.dc.html`.

Os protótipos são especificação, não código. Porte para React com CSS Modules e os tokens `--sb-*` de `src/styles/subido.css`, como foi feito com o F no onboarding.

O Davi pediu "um workflow para cada tela". Por isso a fundação, que é comum às quatro, vem antes, e depois rodam os 4 workflows em paralelo.

## Decisões (premissas técnicas)

- **Dados de exemplo:** ficam em `src/features/plataforma/exemplo/`.
  - Um arquivo só de dados fictícios, coerentes entre as telas: o mesmo lead aparece no Chat, no Kanban e em Contatos.
  - Os tipos são `Pick<Tables<"…">, colunas>` de `src/integrations/supabase/types.ts`, então os nomes são os das colunas do banco.
  - O estado fica em memória, com React (provedor + reducer puro). Recarregar volta ao começo. Nada vai ao banco.
  - Trocar pela leitura real depois é trocar o provedor, não as telas.
- **Ver como:** `src/features/plataforma/papel.tsx`, com padrão `admin`.
  - O topo da casca ganha o selo "Exemplo" e o seletor "Ver como: Admin / Atendente".
  - O menu do admin tem as 7 áreas. O atendente não vê a Configuração: ela some do menu dele, e o tour pula essa parada. É a decisão do Davi na spec, confirmada em 30/10; a primeira versão deste plano dizia "só a situação".
- **Peças comuns:** ficam em `src/features/plataforma/comum/` e saem do desenho do Chat final (a lista e as mensagens da opção A, que o Davi escolheu), porque Chat, Kanban e Contatos repetem as mesmas peças.
- **Onde vai cada tela:** em `src/features/plataforma/<chat|kanban|configuracao|contatos>/`. A rota `src/routes/app/<tela>.tsx` só troca o componente. O `routeTree.gen.ts` não muda.
- **Configuração:** reaproveita, só importando e sem editar, as peças do onboarding (`src/features/onboarding/lista/`, `conexao/`, `cerebro/`, `useValidacao`). Se precisar mudar uma delas, faça uma cópia local na pasta da tela.
- **Chat, larguras (mudou na construção):** as 3 colunas (lista, conversa e ficha) só ficam juntas a partir de 1280 px, e não de 1180 px como no protótipo.
  - De 1280 a 1359 px, as larguras se ajustam à janela, com a lista de pelo menos 300 px.
  - A partir de 1360 px, valem as medidas do protótipo: lista de 288 px e ficha de 320 px.
  - Falta conferir no print a passagem de 1359 para 1360 px, em que a lista cai de 340 para 288 px.
- **Fora desta rodada:**
  - Contexto, Dashboard e Equipe ficam como estão;
  - ligar ao banco;
  - gravar o onboarding;
  - funções novas no banco.

## Contratos

**Dados e estado** (`exemplo/`):
- **Tipos:** `Etapa`, `Membro`, `Contato`, `Conversa`, `Mensagem`, `HistoricoEtapa`, `Conexao` (sem `segredos`), `ChaveIA` (sem `chave_cifrada`) e `Configuracao`, cada um um `Pick` das colunas usadas.
  - `Mensagem` ganha os extras de tela que o banco ainda não tem: `reacao?`, `citaId?` e `duracaoS?`.
  - Os enums (`modo`, `motivo_humano`, `origem`, `tipo`, `status`, `etapa_tipo`) vêm de `Enums<…>`.
- **`useExemplo()`:** devolve `{ estado, acoes }`.
  - `estado`: `{ etapas, membros, contatos, conversas, mensagens, historico, conexao, chaves, configuracao, eu }`, sendo `eu` o membro logado.
  - **`acoes`:**
    - `enviarMensagem(conversaId, { texto?, tipo, midia?, citaId? })`: aplica a regra "responder sem assumir": modo humano, responsável = eu, e um evento.
    - `assumir(conversaId)` e `devolverParaNina(conversaId)`.
    - `marcarLida(conversaId)` e `reagir(mensagemId, emoji | null)`.
    - `moverEtapa(contatoId, etapaId, ator: "membro" | "nina")`: grava o histórico.
    - `editarContato(contatoId, campos)` e `apagarContato(contatoId)`: o apagar exige admin.
    - `simularNina(evento)`, para as simulações das telas.
    - `trocarConexao(…)`, `trocarChaveIA(…)` e `salvarRitmo(espera, teto)`: todos exigem admin.
  - **Erros:** a ação recusada devolve `{ ok: false, erro: "sem_permissao" | "sem_conexao_ativa" | "janela_fechada" }`, nunca lança.
- **`usePapel()`:** devolve `{ papel, setPapel }`. **`SeloExemplo`** e **`SeletorPapel`** são os componentes do topo.

**Peças comuns** (`comum/`, cada uma com `.module.css` próprio e classes com prefixo único):
- **`Gaveta`:** `{ aberta, aoFechar, lado?: "direita", largura?, rotulo, children }`. Prende o foco, fecha com Esc e no véu, e no celular ocupa a tela cheia.
- **`MenuSuspenso`:** `{ rotulo, itens: { id, texto, contador?, tom? }[], valor, aoEscolher }`. Navega pelas setas, Home, End e Esc, e devolve o foco ao botão.
- **`AvatarLead`:** `{ nome, cor?, selo?: "nina" | "membro" | "celular" | "aguardando" | "falha", iniciaisMembro?, tamanho? }`. As iniciais aparecem inteiras, sem o selo cobrir.
- **`LinhaConversa`:** `{ conversa, contato, ultima, situacao, selecionada?, aoAbrir, extra? }`. É a linha da lista do Chat final, e o Kanban reusa como card.
- **`Bolha`:**
  - props: `{ mensagem, autor, agrupada?, aoResponder?, aoReagir?, aoTentarDeNovo? }`;
  - as 4 origens no desenho do Chat final;
  - os tipos texto, áudio (player e transcrição que abre e fecha), imagem (amplia), documento, vídeo e figurinha;
  - os ícones de situação e a citação com a linha curva.
- **`EventoConversa`:** a linha central pequena ("A Nina moveu para Qualificado").
- **`CaixaEscrever`:** `{ conversaId, bloqueio?: "sem_conexao" | "janela_fechada", faixa?, aoEnviar }`.
  - texto com várias linhas (Enter envia; Shift+Enter quebra a linha);
  - anexar e gravar áudio, simulados com timers;
  - emoji e citação.
- **`tempo.ts`:** `horaCurta(iso)`, `tempoRelativo(iso, agora)` e `dataLonga(iso)`, sempre no fuso de São Paulo e nunca com `toISOString()` para o dia.

## Tasks

| # | Tipo | O quê | Arquivos (só estes) | Aceite |
|---|---|---|---|---|
| F1 | fundação | Dados de exemplo, estado, Ver como, selo Exemplo no topo, ajuste dos textos falsos dos atalhos e o teste das áreas vazias, que passa a cobrir só Contexto, Dashboard e Equipe | `src/features/plataforma/exemplo/**`, `papel.tsx`, `Layout.tsx` (só o topo), `atalhos.ts`, `src/test/c5-plataforma.test.tsx`, `src/test/t0-exemplo.test.ts(x)` | `bun run test` e `bunx tsc --noEmit -p .` verdes; testes do reducer: cada ação, a permissão e os erros |
| F2 | fundação | `Gaveta`, `MenuSuspenso`, `AvatarLead`, `LinhaConversa`, `tempo.ts` | `src/features/plataforma/comum/{Gaveta,MenuSuspenso,AvatarLead,LinhaConversa,tempo}*`, `src/test/t0-comum-a.test.tsx` | Testes de teclado, foco, Esc e virada de dia no fuso de São Paulo; `tsc` limpo |
| F3 | fundação | `Bolha`, `EventoConversa`, `CaixaEscrever` | `src/features/plataforma/comum/{Bolha,EventoConversa,CaixaEscrever}*`, `src/test/t0-comum-b.test.tsx` | Testes: as 4 origens, os 6 tipos, a situação, Enter e Shift+Enter, os bloqueios; `tsc` limpo |
| C1 | construção | Chat: a página de 3 colunas, a lista (busca e um filtro só), a ficha do lead e a rota | `src/features/plataforma/chat/{TelaChat,Lista,Ficha}*`, `src/routes/app/chat.tsx`, `src/test/t1-chat.test.tsx` | Testes: filtrar, abrir, editar a ficha, mover etapa, apagar só como admin |
| C2 | construção | Chat: a conversa (cabeçalho com o bastão, mensagens, cartões de passagem, caixa de escrever) | `src/features/plataforma/chat/{Conversa,Bastao,Passagem}*`, `src/test/t1-chat-conversa.test.tsx` | Testes: assumir, devolver, responder sem assumir, bloqueios |
| K1 | construção | Kanban 2: o quadro (colunas, cards, filtro, faixa "Nina ao vivo", "Desde que você saiu", mover com a marca da Nina, editar etapas para admin) e a rota | `src/features/plataforma/kanban/{TelaKanban,Coluna,Card,Faixa}*`, `src/routes/app/kanban.tsx`, `src/test/t2-kanban.test.tsx` | Testes: arrastar e "Mover para…", o filtro, editar etapas só como admin |
| K2 | construção | Kanban 2: a gaveta do lead (infos à esquerda, chat à direita) e a etapa que vira chat | `src/features/plataforma/kanban/{GavetaLead,EtapaChat}*`, `src/test/t2-kanban-gaveta.test.tsx` | Testes: abrir, fechar com Esc e mandar mensagem |
| G1 | construção | Configuração 3: o caminho da mensagem, os 4 blocos, trocar com as peças do onboarding, a vista do atendente; os testes antigos da Configuração em `c5-vistas` são trocados | `src/features/plataforma/configuracao/**`, `src/routes/app/configuracao.tsx`, `src/features/plataforma/vistas/{VistaConfiguracao.tsx,index.ts}`, `src/test/c5-vistas.test.tsx` (só a parte da Configuração), `src/test/t3-configuracao.test.tsx` | Testes: testar, trocar, desconectar com confirmação, o atendente sem chave |
| P1 | construção | **Parado pelo Davi em 30/10, antes de começar.** Contatos 1: a lista (busca, filtros, ordem) e o perfil em capítulos com a jornada, o que a Nina sabe, as mídias e a ficha | `src/features/plataforma/contatos/**`, `src/routes/app/contatos.tsx`, `src/test/t4-contatos.test.tsx` | Testes: buscar, filtrar, abrir o perfil, editar observações, custo e apagar só como admin |

## Execução
- **Fundação:** F1, F2 e F3 em paralelo, porque os arquivos não se cruzam (opus high). Depois, 1 revisor por task contra o contrato (opus xhigh) e o corretor (opus high).
- **Construção:** só depois da fundação revisada. São 3 workflows em paralelo, um por tela: Chat (C1 + C2), Kanban (K1 + K2) e Configuração (G1). Contatos (P1) foi parado pelo Davi. Cada um tem a construção (opus medium; sobe para high se falhar), 1 revisor de front (opus xhigh), 1 corretor (opus high) e 1 checagem (opus medium). As tasks de uma mesma tela não mexem nos mesmos arquivos.
- **Agentes:**
  - podem ler e editar só os arquivos da task e rodar `bun run test`, `bunx tsc --noEmit -p .` e comandos de leitura;
  - não usam MCP, git, servidor, instalação, ssh, docker nem banco;
  - o relatório fecha com `acoes_com_efeito`.
- **Sessão principal:** `tsc`, a suíte inteira e o build no fim. Os prints em 2 larguras (1440 e 390) pelo vite dev em 127.0.0.1 dependem do OK do Davi. Commit só com a ordem dele.
