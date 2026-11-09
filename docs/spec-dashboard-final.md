# Spec: Dashboard, a versão final (31/10/2026)

**Aprovada pelo Davi em 01/11/2026.** `/app/dashboard` abre esta versão direto. As versões A, B, C e D, o seletor de versão e o `?v` saíram: as pastas `versoes/a` a `d`, o `SeletorVersao` e os testes `dv-versao-a` a `d` foram apagados.

Junta pedaços das 4 versões em código (`docs/spec-dashboard.md` continua valendo em tudo o que esta página não muda) e aplica as mudanças que o Davi pediu olhando os prints.

## Decisões do Davi (31/10)

**De onde vem cada pedaço:**

| Pedaço | Vem de | Pasta de origem |
|---|---|---|
| O topo: cabeçalho (saudação, resumo, período), "No Kanban agora" com a Nina no anel e os 4 números | D | `versoes/d/` (Cabecalho, Cartoes: CartaoHub, CartoesNumeros, LugarDaNina; comum.tsx) |
| O cartão do funil e a transição dele na rolagem até a faixa das etapas presa no topo | B | `versoes/b/` (Palco, Funil, coreografia) |
| Os capítulos de cada etapa | A + D | base da A (`versoes/a/Capitulos*`), cabeçalho da D (`versoes/d/Capitulos.tsx`) |
| O resultado do período | D | `versoes/d/Capitulos.tsx` (Resultado) |
| O voo da Nina ao entrar e sair | D | `versoes/d/voo.ts` |

**As mudanças:**
1. **"Precisa de você", com metade da altura do cartão de hoje:**
   - fundo num azul bem claro, da família do azul da Nina, com o texto em `--sb-tinta` e o botão "Abrir no Chat" no azul da Nina (ajuste do Davi em 31/10: o azul forte ficou pesado; o texto branco sobre `--sb-azul` também não passava no contraste AA);
   - "4 conversas esperando você", os 3 rostos pequenos lado a lado (`AvatarLead` sem o selo, sem as bolinhas extras) e o botão "Abrir no Chat" (`/app/chat`);
   - com zero esperando: "Ninguém esperando por você" e o mesmo botão;
   - com problema na IA: a frase da fundação, sem falar de chave para o atendente.
2. **O cartão do Contexto, na outra metade (embaixo do "Precisa de você", na mesma coluna):** "Contexto da Nina · 6 de 8 campos" (`CONTEXTO_EXEMPLO` da fundação), uma barrinha de progresso e o botão "Completar o contexto" (`/app/contexto`). Com 8 de 8: "Contexto completo · versão 6" e "Abrir o Contexto". Cartão claro, como os outros.
3. **A Saúde mais visual:**
   - um medidor em meio círculo dividido numa parte por item: WhatsApp, a Nina respondendo, o modelo de IA, a escuta de áudio e os problemas; cada parte na cor do estado (ok, atenção, parado);
   - no centro, a frase geral da fundação ("Tudo funcionando", "1 ponto de atenção", "A Nina parou");
   - embaixo, um ícone com uma palavra por item; o detalhe abre ao passar o mouse, no foco ou no clique (dica acessível, fecha com Esc);
   - o Contexto sai da Saúde, porque tem cartão próprio;
   - o atendente vê 3 partes (WhatsApp, a Nina respondendo, problemas), sem o modelo de IA e sem a escuta;
   - "Abrir a Configuração" continua, só para o admin.
4. **Os capítulos:**
   - a base da A: o cartão grande do fluxo (o número, a barra empilhada de avançaram, ainda estão, perdidos e sem resposta, e as entradas por dia), o "Agora nesta etapa" e a faixa de números embaixo;
   - o cabeçalho da D: o nome e o número da etapa juntos ("Novo · 190 leads chegaram") e a frase da fundação;
   - os blocos alternam de lado de um capítulo para o outro;
   - o capítulo "Para onde foram os que saíram" segue a mesma linguagem.
5. **A Nina na faixa das etapas:** quando o funil vira a faixa presa no topo, o símbolo da Nina aparece no centro dela, com 3 itens de cada lado (Novo, Em qualificação, Qualificado | Nina | Em negociação, Ganho, Para onde foram). Ela entra junto com a formação da faixa (escala e opacidade ligadas ao `--p`, sem salto) e sai ao rolar para cima. Clicar nela abre o "Fale com a Nina" (`#nina-gatilho`), como no topo. A transição da B continua contínua: cada coluna vira o chip dela, agora no lugar que a faixa com a Nina no centro reserva.

**Premissas:**
- A final mora em `versoes/final/`. Até a aprovação, abria em `/app/dashboard?v=final` e aparecia no seletor como "Versão Final"; desde 01/11 abre em `/app/dashboard`, sem seletor, e A, B, C e D foram apagadas.
- Tudo da spec principal continua: os ganchos da 14.5, o atendente sem "US$", "chave" e "crédito", nenhum número calculado na versão (toda variação por `variacaoDe`), o celular em 390 px sem rolagem para o lado, o movimento reduzido sem palco, a régua da 7.4.

**Ajustes do Davi depois de ver a prancha (31/10):**
1. Na virada para a faixa, o cartão do funil encolhe junto com as barras e os números (nada de cartão grande e vazio), a Nina entra já com a cor dela e o 1º capítulo sobe colado embaixo da faixa.
2. O "Agora nesta etapa" estica até a altura do cartão do Fluxo ao lado, com o "Ver todos no Kanban" preso no pé; o mesmo nos blocos de "Para onde foram os que saíram".
3. O "Precisa de você" em azul bem claro (acima). No "No Kanban agora", as etapas, os números e o rodapé só aparecem quando a Nina pousa, com o anel se desenhando e as etapas entrando em sequência; sem voo ou com movimento reduzido, tudo já nasce no lugar.
4. Uma pílula "Role para ver cada etapa", com a seta se mexendo devagar, deixa claro que a página continua depois do funil; ela some quando a faixa se forma.

## Contrato

- `src/features/plataforma/dashboard/versoes/final/TelaDashboardFinal.tsx` exporta `TelaDashboardFinal()` (sem props), como as outras versões. A raiz tem `data-dash="pagina"`, `data-versao="final"`, `data-area="dashboard"` e `aria-labelledby={ID_TITULO_DASHBOARD}`; o h1 é a saudação com `id={ID_TITULO_DASHBOARD}` e `tabIndex={-1}`.
- Os arquivos copiados das versões vão para dentro de `versoes/final/` e passam a ser da final. Nada importa de `versoes/a`, `b`, `c` ou `d` (elas foram apagadas em 01/11).
- O teste é `src/test/dv-versao-final.test.tsx`.

## Tarefas

| Tarefa | Quem | Arquivos | Pronto quando |
|---|---|---|---|
| T0 Ligar a versão final | sessão principal | `SeletorVersao.tsx`, `TelaDashboard.tsx`, um marcador em `versoes/final/`, `d0-tela-dashboard.test.tsx` | `?v=final` abre o marcador; o seletor mostra "Versão Final"; d0 e tsc passam |
| T1 Construir a final | 1 agente (Opus, high) | `versoes/final/**`, `dv-versao-final.test.tsx` | os itens 1 a 5 acima estão na tela; o teste cobre a lista da seção 16 da spec principal mais os itens 1 a 5; teste e tsc passam |
| T2 Revisão com prints | 3 revisores (Opus, xhigh): visual, movimento, funcional | só leitura | lista de problemas com print e arquivo:linha |
| T3 Correção e checagem | 1 corretor (Opus, high) e 1 checagem (Opus, medium) | os de T1 | altos e médios resolvidos; teste e tsc passam |
| T4 Publicar | sessão principal | o pacote do protótipo, o quadro e a página das versões | a prancha "Dashboard · Final" roda no quadro |
| T5 Deixar a final como o Dashboard (01/11, depois da aprovação) | sessão principal | `TelaDashboard.tsx`, a rota, `d0-tela-dashboard.test.tsx` e `d0-tela-falsa.tsx`; apaga `versoes/a` a `d`, o `SeletorVersao` e os testes `dv-versao-a` a `d` | `/app/dashboard` abre a final sem `?v`; a suíte, o tsc e o build passam |

**Critérios medidos nos prints (sessão principal):** em 1440 × 900 o funil espia com o começo das barras; em 390 a largura do documento é 390; em p = 1 a faixa tem a Nina no centro e os 6 itens, 3 de cada lado; em p = 0,9 nada aparece dobrado nem cortado.

## Execução
T0 agora, pela sessão principal. T1 depois, num workflow, com um agente só, porque os pedaços se encaixam na mesma página. T2 depois dos prints. T3 depois de T2. T4 no fim.
