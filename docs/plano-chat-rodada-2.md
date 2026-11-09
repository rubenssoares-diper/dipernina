# Plano: Chat, rodada 2 (30/10/2026)

O pedido do Davi, em 30/10, veio com um print em tela larga. Ele achou o Chat "muito carregado, poluído e pequeno" e pediu:
- as 3 colunas ocupando toda a largura;
- mudanças em cada coluna;
- uma visão geral para limpar mais.

O resto do Chat continua como está: as regras de `docs/spec-telas-plataforma.md`, o teclado e o leitor de tela.

As decisões marcadas **(rec.)** são as recomendações das 4 perguntas de 30/10. O Davi respondeu "ok" no mesmo dia: todas valem, com as premissas.

## Decisões

**Do Davi (30/10).** Elas trocam, no Chat, o "desenho da A" e o "nome ao lado da foto na ficha" da spec.
1. O Chat ocupa toda a largura ao lado do menu.
2. Lista:
   - sem os 3 blocos, que viram opções do filtro;
   - a busca mais fina;
   - cada linha só com a foto com as iniciais (sem a bolinha de quem atende), o nome, a hora e a última mensagem, sem a 3ª linha;
   - à direita, uma bolinha de situação: o número de não lidas, amarela quando precisa de alguém e vermelha quando está atrasada.
3. O bastão fica pequeno, na linha do nome, e os dois lados trocam de lugar ao escolher.
4. Mensagens com a hora dentro do balão e sem o nome em cima: fica só a bolinha de quem falou.
5. A citação perde a linha curva entre a mensagem citada e a resposta.
6. A passagem perde o cartão: fica a bolinha da Nina, a seta para quem ela passou, o motivo e a hora.
7. A ficha perde a foto e o nome no topo.

**Recomendações (rec.)**
- P1. A lista vai pela mensagem mais recente. O botão do filtro ganha um pontinho amarelo ou vermelho quando alguém espera.
- P2. O balão novo e a caixa sem a dica valem também no chat do Kanban, que usa as mesmas peças.
- P3. Quem atende fica na frente, destacado, e o outro lado fica atrás, como ação. Ao clicar, os dois trocam de lugar.
- P4. Os 8 cortes da visão geral:
  - a) sai o relógio do bastão; o cabeçalho fica com uma linha curta; da ficha saem "Quem atende", "Por que saiu da Nina" e "Aguardando desde";
  - b) a faixa sobre a caixa só aparece com outra pessoa atendendo ou com a Nina parada por falha (os bloqueios de conexão e janela continuam). Nos outros casos, o aviso vira o texto da caixa vazia. Sai a dica "Enter envia";
  - c) ao assumir e ao devolver, sai o aviso flutuante. O "a tela avisa" da spec passa a ser a linha "Você assumiu a conversa · 18:52";
  - d) "Lida por…" vira os vistos dentro do balão;
  - e) sai o título "Chat" da lista;
  - f) a etapa da ficha fica numa linha, sem "desde…" e sem "Novo / Ganho ou Perdido"; sai o "do WhatsApp" do telefone;
  - g) barras de rolagem finas;
  - h) letras maiores (ver Contratos).

**Premissas**
- Espera e cor:
  - "atrasada" é esperar 10 min ou mais (`ESPERA_LONGA_S`), e a falha da IA segue a mesma regra de cor;
  - com não lidas e espera juntas, o número fica amarelo ou vermelho.
- O filtro tem, nesta ordem: Todas, Precisam de você (o antigo "Aguardando humano"), Não lidas, Comigo, Com a equipe (membro ou celular) e Com a Nina.
- Ao abrir o Chat, abre a 1ª da lista.
- O cabeçalho mostra uma linha:
  - "Aguardando há 13 min", em âmbar e vermelho a partir de 10 min;
  - ou "Empresa · Etapa";
  - ou "Respondida pelo celular · Etapa".
- No celular, o bastão usa rótulos curtos.
- O selo "Exemplo" sai do Chat (Conversa e Ficha), e o "Ver como" sai do topo. O exemplo fica sempre como admin. É decisão do Davi de 30/10, dada na sessão do Kanban (spec, "Topo sem o modo exemplo e Kanban").
- **Largura, conflito resolvido:** o item 2 dessa seção dizia "só o Kanban ocupa a largura inteira". Perguntado, o Davi respondeu "Largura toda" para o Chat em 30/10. A sessão das telas aplica o F1 e corrige a spec.
- Larguras (ajustadas na revisão de 30/10):
  - a partir de 1360 px:
    - lista `clamp(300px, 20vw, 400px)`;
    - ficha `clamp(320px, 20vw, 400px)`;
    - a conversa fica com o resto, com as mensagens e a caixa num miolo de até 1120 px;
  - de 1280 a 1359 px, fica como estava;
  - de 900 a 1279 px, a lista vai a `clamp(248px, calc(26vw + 6px), 300px)`.
- Linha da lista:
  - ela é peça do Chat (`chat/LinhaChat.tsx`);
  - o `LinhaConversa` comum não muda, porque a etapa em chat do Kanban usa ele;
  - o modo `compacta` dele não serve: mantém o selo e põe a espera no lugar da hora.
- **Fora:**
  - o card e a etapa em chat do Kanban;
  - Contatos;
  - o topo e o menu da casca;
  - os protótipos.

## Contratos

**Fundação, pedida à sessão das telas.** Ela é dona de `comum/` e de `Plataforma.module.css`. Ela aplica, roda os testes `t0-*`, `t2-*`, `d0-*` e `dv-*` e avisa.
- **F1** `Plataforma.module.css`: no computador, `.platMain[data-area-aberta='chat'] > .platConteudo { width: 100% }`. Sai o teto de 1344 px, só no Chat.
- **F2** `comum/Bolha`:
  - sem a linha de cima (nome, papel e hora), que continuam no nome acessível;
  - a hora no canto de baixo do balão, com "editada" antes;
  - a hora por cima da mídia em imagem, vídeo e figurinha, e dentro da pílula no áudio;
  - os vistos ao lado da hora, em toda mensagem enviada; "Não enviada · Tentar de novo" continua embaixo;
  - a bolinha de quem falou na 1ª mensagem de cada grupo: o lead à esquerda; a Nina (símbolo), a equipe (iniciais) e o celular (ícone) à direita;
  - `AutorBolha.iniciais?: string` (opcional);
  - a citação numa caixa com a barra colorida e o nome de quem foi citado; saem a linha curva e o "Respondendo a".
- **F3** `comum/CaixaEscrever`:
  - sai a dica de teclado;
  - prop opcional `dica?: string` para o texto da caixa vazia; o padrão é "Escreva para <destinatário>".

**Chat (esta sessão)**
- `LinhaChat`:
  - props `{ id, conversa, contato, ultima, autorUltima?, digitando, selecionada, agora, aoAbrir, onKeyDown }`;
  - exporta `sinalDaLinha(conversa, agora): { cor: "azul" | "amarelo" | "vermelho" | null; n: number }`, puro;
  - o nome acessível continua completo.
- `Lista`:
  - `FiltroLista = "todas" | "aguardando" | "nao_lidas" | "comigo" | "equipe" | "nina"`;
  - `ordemDaLista` vira a ordem por recência.
- `Bastao`:
  - as props de hoje, menos `esperaS`;
  - no DOM, a ordem segue a tela: Nina e depois Pessoa só no estado `nina`; nos outros, Pessoa e depois Nina;
  - a troca anima a posição em ~250 ms (sem animação com "reduzir movimento"), e o foco vai para o campo;
  - os nomes acessíveis de hoje ficam.
- `Conversa`:
  - faixa só com outra pessoa atendendo ou com a Nina parada por falha;
  - nada de aviso flutuante ao assumir e ao devolver; o leitor de tela continua avisando;
  - depois de F2 e F3, passa `iniciais` ("VC" para quem olha) e `dica` ("Escreva para Rafael · você assume ao enviar").
- `Passagem`:
  - as props de hoje;
  - uma linha centrada, sem fundo: a rota, o texto curto (`MOTIVO_CURTO`, "Você assumiu a conversa", "Você devolveu para a Nina", "Respondida pelo celular") e a hora;
  - a falha em vermelho;
  - `role="note"` com a frase inteira.
- `Ficha`:
  - Contato: Nome (editável), Nome no WhatsApp, Telefone, Empresa e E-mail;
  - "Atendimento": Primeira mensagem, Devolvida à Nina (se houver) e Custo de IA (só o admin);
  - a etapa numa linha ("Qualificado · há 21 h"), com a barra e o "Mover para…".
- Tamanhos (h), e as mensagens continuam com 16 px:
  - na lista, a prévia com 14,5 px e a hora com 13 px;
  - no cabeçalho, o nome com 18 px e o estado com 13,5 px;
  - na ficha, os valores com 15 px e os rótulos com 13 px;
  - na passagem, 13 px.

**Abrir pelo endereço** (pedido da sessão dos Contatos para o botão "Abrir no Chat", aprovado pelo Davi; feito pela sessão principal depois de A)
- A rota `src/routes/app/chat.tsx` ganha `validateSearch` com `conversa?: string`.
- `/app/chat?conversa=<id>` abre com a conversa selecionada e a lista rolada até ela. No celular, abre em tela cheia, com o foco no "voltar".
- Id que não existe é ignorado: o Chat abre normal.
- A `TelaChat` recebe `conversaInicial?: string`. O teste vai no `t1-chat.test.tsx`.

**Revisão com prints (30/10)**
- 4 revisores, um por lente: o pedido, o visual, a acessibilidade e o código. Depois, triagem e um cético por achado.
- Dos 53 achados brutos, 37 do Chat foram confirmados. O corretor fez 31 deles e mais os 4 conhecidos (K1 a K4), e a checagem conferiu.
- A sessão principal corrigiu mais 2, medindo na tela:
  - a página rolava 80 px ao editar o nome (os textos de leitor de tela da ficha escapavam da área que rola);
  - a caixa de escrever encolhia (margem automática numa coluna flex).
- 3 achados eram da fundação e foram para a sessão das telas: a dica no nome acessível, o ícone da faixa e o botão da Nina no celular.
- Ficaram para o Davi:
  - A16: tirar da conversa as linhas "moveu para", que já estão no histórico da ficha;
  - A26: abrir o Chat marca como lida a conversa que abre sozinha.
- Premissas da sessão principal, que o Davi pode trocar:
  - A17: nos notebooks (1366 a 1440 px), as colunas ficam como estão;
  - A18: o botão do filtro não fica azul quando o filtro está ligado; fica só o pontinho de espera, porque a etiqueta embaixo já diz o filtro;
  - A21: a faixa de falha começa pelo motivo e encurta.
- **Aprovado pelo Davi pelas folhas de prints em 31/10.**
  - A 2ª revisão (regressões, código depois da 1ª e o pedido) parou no limite de uso da conta e não chegou a revisar.
  - A16 e A26 ficaram abertas na aprovação. Depois do commit 3f6a6a2, o Davi mandou fazer as 2 ("Pode fazer"), num commit próprio:
    - A16: a conversa do Chat não mostra mais as linhas "moveu para", e o separador de dia só sai nos dias com mensagem ou passagem. A etapa fica na ficha. O chat dentro do Kanban não muda;
    - A26: a conversa que a tela abre sozinha (a 1ª ao entrar, ou a próxima depois de apagar) só vira lida na 1ª interação dentro dela: clique, toque, roda do mouse, tecla ou foco. Abrir pela lista ou pelo endereço marca na hora.

## Tasks

| # | Quem | O quê | Arquivos (só estes) | Aceite |
|---|---|---|---|---|
| F | sessão das telas | F1, F2 e F3 | `Plataforma.module.css`, `comum/Bolha*`, `comum/CaixaEscrever*`, `src/test/t0-comum-b.test.tsx` | Testes dela verdes, `tsc` limpo, Kanban e Dashboard sem mudança de código |
| A | agente | Colunas 1 e 3 e as larguras | `src/features/plataforma/chat/{Lista,LinhaChat,Ficha,TelaChat}*`, `src/test/t1-chat.test.tsx` | `bunx vitest run src/test/t1-chat.test.tsx` e `bunx tsc --noEmit -p .` verdes. Testes novos: lista sem grupos e por recência; os 6 filtros; linha sem selo e sem 3ª linha; sinal azul, amarelo e vermelho, com relógio de teste e a virada aos 10 min; ficha sem o topo; nome editado em Contato; atendente sem custo |
| B | agente | Coluna 2 | `src/features/plataforma/chat/{Conversa,Bastao,Passagem}*`, `src/test/t1-chat-conversa.test.tsx` | `bunx vitest run src/test/t1-chat-conversa.test.tsx` e `tsc` verdes. Testes novos: a ordem dos 2 botões em cada estado e a troca ao assumir e ao devolver; o foco no campo; a linha de estado e o vermelho aos 10 min; faixa só nos 2 casos; sem aviso flutuante; passagem sem cartão, com o nome acessível completo |

## Execução

1. Depois do "ok", ao mesmo tempo:
   - a sessão principal manda F à sessão das telas;
   - o workflow roda A e B em paralelo (opus 5.5, medium; sobe para high se falhar), sem arquivos em comum.
2. Com F pronta, a sessão principal liga `iniciais` e `dica` na `Conversa` e roda o `tsc` e a suíte inteira.
3. A sessão principal tira os prints (vite em 127.0.0.1:4176), em 1440, 1920 e 390 px:
   - a tela inicial;
   - o filtro aberto;
   - a espera atrasada;
   - outra pessoa atendendo;
   - assumir, no meio da troca e no fim;
   - devolver;
   - responder sem assumir;
   - a citação;
   - as mídias;
   - a ficha rolada;
   - no celular: a lista, a conversa e a ficha.
4. Revisão, no máximo 2 rodadas:
   - 1 revisor de front (opus 5.5, xhigh), com o diff e os prints;
   - 1 corretor (opus 5.5, high);
   - 1 checagem (opus 5.5, medium);
   - depois, prints de novo para o Davi aprovar.
5. Agentes:
   - mexem só nos arquivos da task;
   - rodam só testes, `tsc` e comandos de leitura;
   - não usam MCP, git, servidor, instalação, ssh, docker nem banco;
   - fecham o relatório com `acoes_com_efeito`.
6. Esta sessão não commita, não faz push e não mexe no índice do git: commit e push são só da sessão das telas (regra nova do Davi, 30/10). Com a aprovação do Davi, mando a ela por SendMessage:
   - a lista exata dos caminhos (novos, alterados e apagados);
   - a mensagem do commit;
   - o resultado dos testes e do `tsc`;
   - a dependência da fundação (F vai antes).
