# Spec: Dashboard, a home da Nina (30/10/2026)

Esta spec substitui tudo o que foi dito antes sobre o Dashboard. As 6 propostas antigas foram recusadas.

> **Atualização de 01/11/2026:** o Davi aprovou a versão final (`docs/spec-dashboard-final.md`). As versões A, B, C e D, o seletor de versão e o `?v` saíram; `/app/dashboard` abre a final direto, e ela continua em `dashboard/versoes/final/`. A seção 14.1 mostra as pastas de hoje; o resto do que esta spec diz sobre as 4 versões, o seletor e o `?v` fica como registro de como a página foi feita.

A página vai ser feita **direto em código, em 4 versões paralelas**, cada uma num workflow:

| Versão | Modelo | Referências visuais do Davi |
|---|---|---|
| **A** | Opus 5.5, esforço max | com os prints (`docs/spec-dashboard-referencias.md`) |
| **B** | Opus 5.5, esforço max | sem os prints |
| **C** | Fable 5.1, esforço max | com os prints |
| **D** | Fable 5.1, esforço max | sem os prints |

Esta spec é igual para as 4. Ela define **o que** a página mostra, **como se comporta** e **como a jornada da rolagem acontece**. O **visual** (proporções finas, tipografia dos números, desenho dos gráficos, cores dentro da identidade, microinterações) é onde as versões podem e devem divergir. **Quem não recebeu os prints não deve imitar nenhum dashboard específico.**

---

## 1. O que a página é

O Dashboard vai virar a **home da plataforma**: é a primeira tela que o dono ou a equipe abre de manhã. Por enquanto a ordem do menu e o destino de `/app` continuam como estão.

Em 5 segundos, ela responde a 2 perguntas:
1. **"Precisa de mim agora?"** Quem está esperando alguém da equipe, e se a plataforma está conectada e rodando.
2. **"Como a Nina está indo?"** Volume, velocidade, resultado (funil) e custo do período.

**Como ela se organiza:** a dobra 1 (a tela inteira, sem rolar) é um **resumo de tudo**:
- os atalhos para o Chat e o Kanban;
- os números do atendimento;
- a saúde da plataforma;
- o **funil**, embaixo.

Ao rolar, **o funil se expande** e vira o **detalhamento do funil**, etapa por etapa, com as métricas mais fundas. Ele pode repetir números, agora divididos por etapa. A página termina no **resultado do período**.

**A Nina faz parte da composição** (pedido do Davi, como no Contexto):
- **Na home:** o símbolo dela **mora num lugar próprio da página**, integrado à grade dos cartões, como o centro de onde os números saem. Ela "apresenta" pela presença e pela posição. **Ela não fala nem narra.**
- **Ao entrar no Dashboard:** ela sai do botão do canto e voa até o lugar dela.
- **Ao trocar de tela:** ela voa de volta para o canto, o lugar do chat dela ("Fale com a Nina").

---

## 2. Decisões

### Do Davi
- **A home e o lugar do funil:** a página é a home, um mix de atalhos (Chat e Kanban), métricas de atendimento, custo, tempo de resposta, problemas e saúde da plataforma. O funil fica embaixo da dobra 1 e, ao rolar, se expande no detalhamento por etapa.
- **A Nina na página (30/10):** o símbolo é parte da composição do Dashboard, num lugar próprio da grade, como no Contexto. Ela entra voando do canto e volta para o canto ao trocar de tela. **Não fala nem narra os números.**
- **A transição do funil (30/10):** tem de ser "muito foda, nada cafona". A experiência inteira tem de ser de primeira (seção 7.4).
- **Respostas às dúvidas (30/10):** o Davi aprovou as 4 recomendações:
  - as definições da seção 4;
  - as duas fontes de exemplo (agora × período);
  - o "Pergunte à Nina" no funil, com respostas montadas a partir dos números;
  - os prints no navegador local (vite em 127.0.0.1 e Chromium).
- **Direto em código:** 4 workflows (a tabela acima). Os prints vão só para A e C.
- **Regras que continuam valendo** (`docs/spec-telas-plataforma.md`):
  - dados de exemplo, e os botões mudam só a tela;
  - desde 30/10 (decisão da sessão das telas) o topo não tem mais o selo "Exemplo" nem o "Ver como": no modo exemplo o papel fica sempre admin, e a visão do atendente volta quando o papel vier da conta. As versões continuam prontas para o atendente (o `ProvedorPapel` com `inicial="atendente"` nos testes);
  - o atendente não vê custo nem chave;
  - o período padrão é de 30 dias, contando hoje;
  - os leads contam pela 1ª mensagem (coorte);
  - o custo conta pela data do gasto, em US$.

### Premissas técnicas
- **Onde fica o código:**
  - a página mora em `src/features/plataforma/dashboard/`;
  - a rota `src/routes/app/dashboard.tsx` troca o componente e lê `?v=a|b|c|d`, com validação do TanStack Router;
  - o `routeTree.gen.ts` não muda.
- **A fundação comum:** é escrita ANTES das 4 versões e as 4 a usam sem mudar nada:
  - os dados de exemplo do período e as contas (`dashboard/dados/`);
  - o provedor do painel (período, simulação);
  - o seletor de versão.
- **Os dados de "agora"** vêm do estado de exemplo compartilhado com o Chat e o Kanban (`useExemplo()` de `src/features/plataforma/exemplo/`). Esses arquivos são de outra sessão: só importar, nunca editar. Assim, assumir uma conversa no Chat muda o Dashboard na hora.
- **Os dados de "período"** (7, 30 ou 90 dias) vêm de um gerador de exemplo próprio do Dashboard, determinístico e com as contas fechando (seção 15).
- **Gráficos:** feitos à mão em SVG ou CSS, com os tokens `--sb-*`. Nada de recharts nem de biblioteca de animação.
- **Arquivos de outras sessões:** nada mexe em `Layout.tsx`, `exemplo/`, `comum/`, `chat/`, `kanban/`, `configuracao/`, `atalhos.ts`, `tour.ts` nem `areas.ts`. Os ajustes de texto que o Dashboard deixa desatualizados ficam anotados para depois (seção 18).

### Fora desta rodada
- Ligar ao banco (as funções novas que o banco precisaria estão na seção 18).
- Trocar a home (`/app` → Dashboard) e a ordem do menu.
- Abrir uma conversa específica no Chat ou um filtro do Kanban a partir do Dashboard: os atalhos abrem a tela. O link direto precisa de parâmetro novo nas rotas do Chat e do Kanban, que são de outra sessão.
- Valor de venda em reais, origem do lead (campanha) e motivo de perda: não existem no banco.

---

## 3. Duas fontes de dados: "agora" e "período"

Todo número da página é de um destes dois tipos, e a tela sempre deixa claro qual é:

| Tipo | O que é | De onde vem (exemplo) | Muda com o seletor de período? | Rótulo na tela |
|---|---|---|---|---|
| **Agora** | A foto do momento: quem espera, não lidas, leads no Kanban, conexão, chave | `useExemplo()`: os mesmos 23 leads do Chat e do Kanban | Não | "agora", ou o tempo relativo ("há 12 min") |
| **Período** | O que aconteceu entre o início e o fim do período | Gerador do Dashboard (`dashboard/dados/gerador.ts`) | Sim | "nos últimos 30 dias", "hoje", "de 01/10 a 15/10" |

**Âncoras de data do período:**
- **Leads, funil, ganhos e perdidos:** pela coorte, ou seja, os leads cuja 1ª mensagem caiu no período.
- **Mensagens:** pela data da mensagem.
- **Custo:** pela data do gasto.
- **Problemas:** pela data em que aconteceram.
- Cada cartão com número de período diz a âncora no "como contamos".

**Papel** (`usePapel()` de `src/features/plataforma/papel.tsx`): o atendente nunca vê custo, chave da IA nem o "Abrir a Configuração". O que é só do admin **some sem deixar buraco**: o layout se reorganiza, e nunca aparece "US$ 0", "—" nem um cartão vazio.

---

## 4. Catálogo de métricas (as definições valem para as 4 versões)

A fundação calcula tudo isto. As versões **não calculam número nenhum**: só leem `usePainelDashboard()`.

### 4.1 Agora (de `useExemplo()`)
| Id | Na tela | Definição |
|---|---|---|
| `agora.aguardando` | "Precisam de você" | Conversas aguardando alguém da equipe (`estaAguardando`), com o total, a espera mais longa e a lista ordenada pela espera (nome, motivo curto e espera) |
| `agora.naoLidas` | "não lidas" | Conversas com `nao_lidas > 0` e a soma das mensagens não lidas |
| `agora.comQuem` | "com a Nina / com a equipe" | Conversas por modo agora: Nina, membro (por nome), celular |
| `agora.ninaAtiva` | "a Nina está conversando com N pessoas agora" | `ninaAtivaAgora`, mais quem está "digitando" |
| `agora.kanban` | "No Kanban agora" | Leads por etapa visível (`etapasVisiveis`), na ordem, mais quantos esfriam (`estaEsfriando`) |
| `agora.saude` | "Saúde da plataforma" | Os itens da seção 5.3.3, com o estado geral `ok`, `atencao` ou `parado` |

### 4.2 Período (do gerador; tudo com a comparação contra o período anterior de mesmo tamanho)
| Id | Na tela | Definição | Quem vê |
|---|---|---|---|
| `conversas` | "Conversas" | Leads com pelo menos 1 mensagem (de qualquer lado) no período. É uma conversa por lead, então "conversa" = "lead com movimento" | todos |
| `leadsNovos` | "novos" | Leads cuja 1ª mensagem caiu no período (coorte) | todos |
| `mensagens.recebidas` | "recebidas" | Mensagens do lead, pela data da mensagem | todos |
| `mensagens.enviadas` | "enviadas" | Nina + equipe pela plataforma + celular, pela data. A divisão por origem vai junto | todos |
| `resposta.primeira` | "1ª resposta" | Mediana, nos leads novos, do 1º contato até a 1ª resposta enviada, de qualquer origem | todos |
| `resposta.nina` | "a Nina responde em" | Mediana, por resposta da Nina, da última mensagem do lead até a 1ª bolha dela sair. O p90 vai no detalhe | todos |
| `autonomia` | "resolvidas só pela Nina" | % das conversas do período sem nenhuma mensagem humana e sem passagem para a equipe. A variação aparece em pontos ("+1 ponto"), não em % relativa | todos |
| `passados` | "passados para a equipe" | Separados em: a Nina decidiu passar, e parou por falha (por motivo) | todos |
| `problemas` | "problemas" | Falhas da Nina (chave inválida, sem crédito, áudio sem transcrição, limite de passos, erro do provedor), mensagens que não saíram e mídias que falharam, pela data. Cada item tem a causa provável | todos |
| `custo.total` | "Custo de IA" | Soma do custo das chamadas pela data do gasto, em US$. É um piso: a OpenRouter tem taxa à parte, e há chamadas sem preço | admin |
| `custo.porConversa` | "por conversa" | Custo das respostas da Nina ÷ conversas que a Nina respondeu no período | admin |
| `custo.porGanho` | "por venda" | Custo do período ÷ ganhos do funil do período (coorte); vazio se não houver ganhos | admin |
| `custo.previsaoMes` | "previsão do mês" | (Custo do mês até agora ÷ dias corridos, contando a fração de hoje) × dias do mês. Vazia antes de 3 dias de mês. Só com o período de 30 dias, ou no detalhe | admin |
| `custo.semPreco` | aviso discreto | Chamadas sem preço no período ("o custo pode estar um pouco abaixo do real") | admin |
| `custo.porTipo` / `porModelo` | no resultado | Resposta × transcrição; por modelo e provedor | admin |

### 4.3 Funil (do gerador, pela coorte do período)
**Etapas na ordem do Kanban:** Novo → Em qualificação → Qualificado → Em negociação → Ganho. Perdido é o destino dos que saem.

**Por etapa (`EtapaFunil`):**
- **Chegaram:** quantos passaram pela etapa ou por uma etapa depois dela, sem contar Perdido.
- **Avançaram:** quantos chegaram à etapa seguinte.
- **Ainda estão:** quantos estão hoje nesta etapa, abertos.
- **Abandonaram:** foram para Perdido saindo desta etapa (`perdido`), ou estão parados nela há mais de 7 dias sem responder (`semResposta`, o "7" é configurável na fundação).
- **A conta que tem de fechar:** `chegaram = avançaram + abandonaram + aindaEstao` em toda etapa aberta.
- **Conversão para a próxima:** avançaram ÷ chegaram.
- **Tempo na etapa:** mediana, em horas ou dias, de quem já saiu dela.
- **Custo da Nina na etapa:** respostas dela enquanto o lead estava na etapa (só admin).
- **Mensagens na etapa:** recebidas e enviadas.
- **Movimentos:** quem moveu o lead para a próxima, a Nina ou a equipe.
- **Passados para a equipe** nesta etapa.
- **Entradas por dia** (série).

**Do funil todo:**
- ganhos e perdidos da coorte;
- taxa de ganho (ganhos ÷ leads novos);
- ciclo até o ganho (mediana de dias, do 1º contato até o Ganho);
- perdidos por etapa de origem.

### 4.4 Textos calculados (na fundação, com o mesmo texto para as 4 versões)
- **Saudação (o h1):** pela hora de São Paulo: "Bom dia" (5h–12h), "Boa tarde" (12h–18h), "Boa noite" (18h–5h), seguida do primeiro nome da conta, ou nada.
- **Linha de resumo (estática, embaixo da saudação):** uma frase curta e neutra. Não é fala da Nina e não aparece aos poucos. Conforme o estado:
  - **normal:** "{n} conversas desde ontem · {k} precisam de você"
  - **sem ninguém esperando:** "Tudo em dia · ninguém esperando por você"
  - **problema na IA (admin):** "A Nina parou às {hh:mm}: a chave da IA ficou sem crédito"
  - **problema na IA (atendente):** "A Nina está com um problema técnico · o admin já pode ver"
  - **WhatsApp caiu:** "O WhatsApp desconectou às {hh:mm}"
- **Leituras curtas:** uma frase de leitura dos números, por capítulo do funil e no resultado. É texto de apoio, não fala. Exemplo: "Dos 152 que chegaram, 88 avançaram (58%)".
- **Estado do símbolo da Nina** (`estadoNina`):
  - `acordada` (navy, respira) no normal;
  - `dormindo` (cinza) quando "a Nina parou" (problema na IA, ou WhatsApp caiu);
  - `carregando` (o ponto gira) durante o carregamento do período.

---

## 5. A página: anatomia da dobra 1

### 5.1 Grade e medidas
**Área útil no computador:**
- **Em 1440 × 900:** a largura útil do conteúdo é a área à direita do menu de 240 px, com o padding da página (cerca de 1.136 px; o máximo do conteúdo é `--sb-conteudo-max`). A altura visível embaixo do topo é de cerca de 820 px.

**A dobra 1 em 1440 × 900 tem de mostrar, sem rolar:**
- o herói;
- todos os cartões de resumo;
- o **começo do cartão do funil**: o título, os nomes e números das etapas e o começo das barras.

O resto do funil fica logo abaixo da borda, "espiando". Isso convida a rolar. É por isso que o funil fica embaixo.

**Grade-base sugerida** (12 colunas, espaço `--sb-gap-grade`). Cada versão pode mudar proporções e a composição, mas não o conteúdo:
```
| SAUDAÇÃO (h1) + linha de resumo (8 col)                    | PERÍODO + "atualizado" (4 col) |
| PRECISA DE VOCÊ (4, escuro) | A NINA + KANBAN AGORA (4)    | SAÚDE (4)                      |
| CONVERSAS (3) | MENSAGENS (3) | TEMPO DE RESPOSTA (3) | CUSTO DE IA ou AUTONOMIA (3)       |
| FUNIL DO PERÍODO (12 col) ............................ espiando na borda da dobra .......|
```
O lugar da Nina (seção 5.2) é parte da grade. Na sugestão, ela ocupa o centro da segunda fileira, com o "No Kanban agora" em volta dela.

**Larguras menores:**
- **1280 × 800:** a mesma grade, mais apertada. Nada corta nem sobrepõe, e o funil continua espiando.
- **1024:** grade de 8 colunas, com os cartões de resumo 2 por linha.
- **Abaixo de 900 (celular):** seção 11.

### 5.2 Cabeçalho e o lugar da Nina

**O lugar da Nina:**
- **Onde fica:** o símbolo (`NinaSimbolo` de `src/components/nina/`) mora num **lugar próprio da composição**, com 96 a 160 px no computador, integrado à grade dos cartões. É o centro de onde os números "saem", como no Contexto. Não é um mascote flutuando nem um enfeite no canto.
- **A sugestão-base:** ela no centro do cartão "No Kanban agora", com as etapas de agora arrumadas em volta dela, como pontos ou pequenas colunas ligadas a ela por linhas finas.
- **Liberdade das versões:** podem compor de outro jeito, desde que ela seja parte da grade. Pode ser o centro da segunda fileira, com linhas discretas até os cartões vizinhos, ou o ponto de onde nasce o funil.
- **Ela não fala.** Nada de balão, de digitação ou de frase da Nina na dobra 1. Ela "apresenta" pela presença.
- **Vida em repouso:** o estado vem de `painel.estadoNina`:
  - `acordada`, respirando de leve;
  - `dormindo` (cinza) quando a Nina parou;
  - `carregando` ao trocar o período.
- **Movimento opcional e discreto:** um pulso curto saindo dela até o cartão cujo número acabou de mudar, por exemplo quando chega uma conversa nova "agora".
- **Clicar nela:** abre o "Fale com a Nina", que é o mesmo painel do botão do canto. Faça isso com `document.getElementById('nina-gatilho')?.click()`; o botão está escondido enquanto ela mora aqui, e o painel é do `Layout.tsx`, de outra sessão. O alvo tem pelo menos 44 px e o rótulo "Fale com a Nina".

**O cabeçalho:**
- **À esquerda:** a **saudação** (o título da página, h1) e, embaixo, a **linha de resumo** estática (seção 4.4).
- **À direita:**
  - o **seletor de período**, em segmentos: Hoje · 7 dias · 30 dias · 90 dias · Personalizado (duas datas, de e até, com validação: o fim não pode passar de hoje e o início não pode ser depois do fim; até 1 ano);
  - embaixo, discreto: "comparado com os 30 dias anteriores" e "atualizado às 14:45".
- O topo da casca não tem mais o selo "Exemplo" nem o "Ver como" (decisão de 30/10). O Dashboard também não põe.

### 5.3 Cartões de resumo
Os cartões do Subido são brancos, sem borda e com `--sb-r-card`, salvo o de contraste.

Cada cartão de período tem:
- um rótulo curto;
- o número grande;
- a variação contra o período anterior, com seta e cor pelo **sentido**: verde quando melhora, âmbar ou vermelho quando piora. Para custo, subir é âmbar, nunca vermelho. Para tempo de resposta, descer é verde;
- uma linha de apoio;
- um mini gráfico do período;
- um "como contamos" (ícone de informação, com dica no foco e no hover, com a definição da seção 4).

#### 5.3.1 "Precisa de você" (o atalho para o Chat)
- **Visual:** o **cartão escuro de contraste** da página (navy), o mais forte da dobra.
- **Número grande:** quantas conversas aguardam a equipe agora. Embaixo, "a mais antiga espera há 12 min".
- **Lista com as 3 que esperam há mais tempo:** `AvatarLead` com o selo, o nome, o motivo curto (`MOTIVO_CURTO` de `comum/LinhaConversa.tsx`) e a espera.
- **Linha secundária:** "13 não lidas em 7 conversas" e "Marina está com 3".
- **Botão:** "Abrir no Chat" vai para `/app/chat`.
- **Com zero esperando:** um estado calmo e positivo, como "Ninguém esperando. A Nina está cuidando de tudo.", com o número de conversas que a Nina atende agora.
- **Com problema na IA:** o motivo aparece ("parada: chave sem crédito"), e a contagem inclui as paradas.

#### 5.3.2 "No Kanban agora" (o atalho para o Kanban; na sugestão-base, também o lugar da Nina)
- **As 6 etapas:** com o nome e a contagem de agora (a mesma do Kanban), num mini gráfico proporcional (colunas ou barra empilhada). Ganho e Perdido ficam mais discretos.
- **"esfriando":** quantos leads estão esfriando, com o ícone ou a cor de frio da linguagem do Kanban.
- **"a Nina está em N conversas agora":** quando houver.
- **Botão:** "Abrir o Kanban" vai para `/app/kanban`.
- **Não confundir com o funil do período:** este cartão é a foto de agora.

#### 5.3.3 "Saúde da plataforma"
**Estado geral, com selo e frase:**
- "Tudo funcionando" (verde);
- "1 ponto de atenção" (âmbar);
- "A Nina parou" (vermelho).

**Itens, uma linha cada, com ponto de estado e detalhe:**
1. **WhatsApp:** gateway, número e situação (`lerWhats` de `configuracao/leitura.ts`), mais "última mensagem recebida há X", da mensagem de entrada mais recente do exemplo.
2. **A Nina respondendo:**
   - "última resposta há 40 s · fila em dia";
   - parado quando há problema na IA ou o WhatsApp caiu.
   - É o "motor": no exemplo, sai da última mensagem da Nina e da simulação.
3. **Cérebro** (só admin): motor e modelo, e a situação da chave (`lerCerebro`).
4. **Escuta de áudio** (só admin): `lerEscuta`. "Não configurada" é atenção: "os áudios vão para a equipe".
5. **Contexto:** "6 de 8 campos · versão 6", com o link "Completar" para `/app/contexto`. É um valor de exemplo da fundação.
6. **Problemas no período:** "3 problemas nos últimos 30 dias", que abre a lista (cada item com data, causa provável e ação: "Ver conversa" vai ao Chat, "Abrir a Configuração" só para o admin).

**Link do cartão:** "Abrir a Configuração", só para o admin.

**Para o atendente:** sem os itens 3 e 4. Se houver conversas paradas por chave, aparece "Problema na IA: o admin precisa olhar".

#### 5.3.4 Os 4 números do período
1. **Conversas:**
   - **número:** `conversas` com a variação;
   - **apoio:** "48 novas";
   - **mini gráfico:** conversas por dia.
2. **Mensagens:**
   - **números:** dois, "2.268 recebidas" e "2.271 enviadas", com a variação de cada uma;
   - **apoio:** "92% pela Nina";
   - **mini gráfico:** recebidas × enviadas por dia (duas séries que se distinguem também pela luminosidade).
3. **Tempo de resposta:**
   - **número:** `resposta.primeira` (ex.: "42 s"), com a variação;
   - **apoio:** "a Nina responde em 18 s";
   - **mini gráfico:** a mediana da Nina por dia.
4. **Custo de IA** (admin):
   - **número:** `custo.total` (ex.: "US$ 47,39"), com a variação;
   - **apoio:** "US$ 0,21 por conversa", mais "previsão do mês US$ 51" quando couber;
   - **mini gráfico:** custo por dia.
   - **Para o atendente**, este lugar vira **"Resolvidas só pela Nina"** (`autonomia`, ex.: "84%", com variação e "31 passadas para a equipe").

### 5.4 O cartão do funil (embaixo da dobra 1)
- **Título:** "Funil do período", mais a âncora: "dos 184 leads que chegaram nos últimos 30 dias".
- **Uma coluna por etapa** (Novo, Em qualificação, Qualificado, Em negociação, Ganho), cada uma com:
  - o nome;
  - o número grande de **chegaram**;
  - a **conversão** a partir da etapa anterior ("82%");
  - uma **barra** proporcional a quem chegou.
- **Entre uma etapa e a próxima:** a **queda** (os que abandonaram), visível e quantificada no hover e no foco: "31 saíram aqui: 19 perdidos, 12 sem resposta há mais de 7 dias".
- **Hover/foco numa etapa:** uma dica com chegaram, conversão e abandono.
- **Embaixo:** "Pergunte à Nina sobre o funil", uma linha com 2 ou 3 perguntas sugeridas (ex.: "Onde eu mais perco leads?", "O que mudou em relação ao mês passado?"). Ao escolher, a Nina responde com 1 ou 2 frases **montadas pela fundação a partir dos números** (sem IA de verdade; é exemplo). Se o Davi não quiser, sai (seção 19).
- **Uma dica discreta de rolagem:** "Role para ver cada etapa ↓", que some ao rolar.

---

## 6. A Nina entrando e saindo (o voo)

**A regra do Davi:**
- **Na home:** a Nina mora no lugar dela na composição.
- **Ao trocar de tela:** ela vai para o lugar do chat dela, o botão do canto.

**É toda vez:** sempre que o Dashboard monta (entrar na rota) ou desmonta (sair dela), não só na 1ª vez.

**Entrada** (até 1,6 s):
1. **(0 ms)** A página monta com o lugar da Nina vazio. Ponha um marcador invisível do tamanho do símbolo, para o layout não pular. Os cartões estão no lugar, e na 1ª vez da aba eles entram num fade com deslocamento de 8 px e 60 ms entre eles.
2. **(0–950 ms) O voo.** O símbolo sai do botão do canto e voa até o lugar dele, crescendo, com `useVooNina()` de `src/components/nina/VooNina.tsx`:
   - `origem = medirNina('nina-gatilho')`;
   - `voo.pousar(origem)`;
   - `alvo = await rolarAteEMedir(elementoDoLugar)`;
   - `await voo.voar(alvo, { estado: painel.estadoNina })`;
   - mostrar o símbolo da página no lugar;
   - `voo.soltar()`.
3. **O botão do canto fica vazio enquanto ela mora no Dashboard:**
   - no início do voo, `#nina-gatilho` recebe `style.visibility = 'hidden'`, com `aria-hidden`;
   - na saída, depois do voo de volta, o estilo é devolvido;
   - a desmontagem sempre devolve, mesmo se o voo falhar;
   - não dá para fazer isso pelo `Layout.tsx`, que é de outra sessão. Fica anotado como API futura do Layout.
4. **Ao pousar:** um "assentar" curto, como uma leve compressão e um halo que se abre uma vez. Opcionalmente, as linhas da composição se desenham a partir dela até os pontos e cartões vizinhos.

**Saída** (ao trocar de rota dentro de `/app`):
- **O voo de volta:** na desmontagem, `voo.pousar(posiçãoAtualDoSímbolo)` e `voo.voar(medirNina('nina-gatilho'))`. No fim, o botão do canto volta a aparecer e `voo.soltar()`.
- **Quem segura o voo:** o `VooNinaProvider` fica no `__root.tsx`, então o voo continua durante a troca de rota.
- **Se a próxima tela também tiver um lugar da Nina** (o Contexto, no futuro), o voo vai direto para lá. Não precisa nesta rodada.

**Guardas:**
- não voe se `voo.ativo` (o voo da chegada do onboarding rodando) nem com o tour ativo. Nesse caso, mostre o símbolo já no lugar e esconda o botão do canto no fim do tour;
- se o alvo não existir ou o voo falhar, mostre tudo no estado final;
- com movimento reduzido (`movimentoReduzido()` ou `prefers-reduced-motion`), não há voo: o símbolo já está no lugar, o botão do canto fica escondido enquanto a rota está aberta, e não há fade nem contagem.

**Os números:** na 1ª vez da aba, cada número de cartão sobe contando (600 ms, ease-out) quando o cartão entra. Nas outras vezes, aparecem já no valor. Ao trocar o período, os números mudam com uma transição curta, sem contar do zero.

---

## 7. A jornada da rolagem (o coração da página)

**O pedido do Davi:** "Quando eu rolar, quero que o funil comece a expandir, e daí vai para um detalhamento do funil, com as métricas mais aprofundadas."

### 7.1 Estrutura
```
<section dobra1>                 herói + cartões + (o funil na borda)
<section palco-do-funil>         altura ~ 2,2 telas
  <div sticky top=0, altura = área visível>   o funil que se transforma
<section detalhe>                os capítulos das etapas
<section resultado>              o resultado do período
```
O funil da dobra 1 **é o mesmo elemento** que se transforma no palco. Não é uma cópia que some e outra que aparece.

### 7.2 O progresso da rolagem
- **Quem rola:**
  - no computador é o `.platMain` da casca (`overflow-y: auto`, Plataforma.module.css:237);
  - abaixo de 900 px é o documento.
  - Pegue o **ancestral rolável mais próximo** (suba pelos pais até `overflow-y` auto ou scroll; senão, `window`).
- **O cálculo de `p`, de 0 a 1:**
  - ouça o `scroll` desse ancestral com `requestAnimationFrame` (um quadro por vez) e o `resize`;
  - meça o palco com `getBoundingClientRect`;
  - `p = clamp((topoVisível − topoDoPalco + deslocamentoInicial) / alcance, 0, 1)`.
  - **Calibre para `p` começar a subir no 1º pixel de rolagem**, porque o funil já está na borda da dobra.
- **Aplicação:** passe `p` como variável CSS (`--p`) e como estado só quando cruzar um limiar de fase. **Nada de setState a cada quadro.**
- **Sem `IntersectionObserver` ou em teste (jsdom):** não quebre. Mostre o funil já expandido e o detalhe em fluxo normal.

### 7.3 As fases (em `p`, o progresso do palco)
| Fase | p | O que acontece |
|---|---|---|
| **0. Repouso** | 0 | O cartão do funil como na dobra 1: compacto, com as barras curtas e a dica "role ↓" |
| **1. Crescer** | 0 → 0,45 | O cartão sobe até o topo da área visível e **cresce** até ocupar quase toda a altura visível. As barras ficam mais altas, os números passam de ~28 px para ~44 px, o padding aumenta e o raio diminui um pouco. Os cartões de cima saem pela rolagem normal. A dica e o "Pergunte à Nina" somem |
| **2. Abrir** | 0,45 → 0,8 | O funil **se abre**: embaixo de cada barra aparecem as métricas da etapa (conversão, tempo na etapa, custo na etapa para o admin). As quedas entre as barras se abrem e mostram "31 saíram · 19 perdidos · 12 sem resposta". Aparece o título "O funil, etapa por etapa" |
| **3. Virar índice** | 0,8 → 1 | O funil **encolhe para o alto** e vira um **índice das etapas** preso no topo da área de conteúdo (sticky): uma faixa fina com as 5 etapas (nome, chegaram, mini barra) e "Para onde foram os que saíram". Embaixo dele começam os capítulos |
| **Detalhe** | depois de 1 | O índice fica preso no topo enquanto os capítulos passam. A etapa do capítulo visível fica destacada (scrollspy). Clicar numa etapa do índice rola até o capítulo, com o foco no título dele. No resultado, o índice solta e sai |

**Regras da jornada:**
- **Rolagem de verdade:** a rolagem nunca prende nem pula (nada de scroll-snap obrigatório, nada de sequestrar a roda do mouse). Rolar para cima desfaz cada fase, na ordem inversa.
- **Desempenho:** só `transform`, `opacity` e as variáveis CSS nos elementos que animam. Nada de animar `height` de containers grandes a cada quadro; use `scale` ou `clip-path`, e medidas fixas por fase.
- **Teclado:** a tecla Page Down e as setas funcionam, e o foco nunca fica escondido atrás do índice preso (`scroll-margin-top` nos títulos dos capítulos).
- **Movimento reduzido:** sem palco. O cartão do funil fica na dobra 1, logo abaixo vem o índice das etapas (sticky, se não causar enjoo) e os capítulos em fluxo normal.

### 7.4 A régua da transição: "muito foda, nada cafona" (pedido do Davi)

A transição do funil é o momento-assinatura da página. Ela tem de parecer **engenharia de produto de primeira**: o nível das páginas de produto da Apple, da Stripe ou da Linear quando contam uma história pela rolagem. Elegante, contínua, física e silenciosa. Quem vê tem de pensar "como fizeram isso?", nunca "que efeito exagerado".

**Princípios (obrigatórios):**
1. **Continuidade física:** é o MESMO funil que cresce, abre e vira o índice. Nenhum elemento some num lugar e reaparece em outro sem ligação. Quando algo muda de forma, faça a passagem por transformação (o estilo FLIP: medir antes e depois, animar `transform`), não por corte.
2. **A rolagem é o controle:** a transição acompanha a rolagem 1 para 1 (está "presa" no dedo ou na roda) e nunca roda sozinha por cima. Parou de rolar, parou a animação no ponto. Rolou para trás, desfaz exatamente.
3. **Coreografia em camadas, não tudo junto:** cada fase tem uma ordem clara, e as camadas se sobrepõem levemente, sem esperar uma terminar para a outra começar:
   - primeiro o recipiente (o cartão cresce);
   - depois a estrutura (as barras se alongam);
   - depois o conteúdo (os números e as métricas aparecem);
   - por último os detalhes (as quedas se abrem e os textos de leitura entram);
   - entre as etapas, um atraso pequeno (20 a 40 ms por coluna, convertido em faixa de `p`) dá a sensação de onda da esquerda para a direita.
4. **Tipografia sem distorção:** os números crescem trocando o tamanho em degraus com crossfade, ou por `scale` com a contraescala no texto. Nunca esticados. As etiquetas não "dançam".
5. **Profundidade discreta:**
   - ao crescer, o cartão ganha um pouco mais de sombra e o fundo da página escurece levemente (um véu de 3 a 6%), como se o funil viesse para a frente;
   - ao virar índice, a sombra diminui e o véu some.
6. **Curvas de tempo:** nada linear e nada de mola elástica que quica. Use curvas suaves de entrada e saída (as `--sb-ease-*` ou `cubic-bezier(0.22, 1, 0.36, 1)`). Mapeie `p` por curvas por camada, não `p` cru.
7. **Desempenho de 60 quadros:**
   - só `transform`, `opacity`, `clip-path` e variáveis CSS que alimentam esses três;
   - nada de animar `width`, `height`, `top` nem `box-shadow` grande a cada quadro (troque a sombra por uma camada com `opacity`);
   - `will-change` só durante o palco;
   - nada de React re-renderizando a cada quadro: o `p` vai por variável CSS, e o estado React só troca de fase.
8. **Sem enfeite gratuito:** nada de rotação 3D, nada de partículas, confete ou brilho correndo, nada de gradiente arco-íris, nada de parallax em vários planos, nada de texto que digita, nada de "bounce", nada de escala exagerada (o cartão nunca passa de 100% da área), nada de cor nova. A sofisticação vem do ritmo e da precisão, não da quantidade.
9. **Legível em qualquer ponto:** pausar a rolagem em qualquer `p` mostra uma tela arrumada. Os estados intermediários também são "bonitos", sem sobreposição feia nem texto cortado.
10. **O índice ao final:**
    - o funil encolhe e vira a faixa do índice como se as barras "deitassem" em mini barras dentro dos chips;
    - cada coluna do funil vira o chip da etapa dela, no mesmo lugar horizontal;
    - os números vão junto, do tamanho grande para o pequeno.
    - É aqui que a maioria erra: faça com capricho.

**Um roteiro-base da transição (as versões podem melhorar, mas não piorar):**
| p | Recipiente | Barras | Conteúdo | Detalhes |
|---|---|---|---|---|
| 0 → 0,15 | O cartão começa a subir junto com a rolagem; a dica "role ↓" some | — | — | — |
| 0,10 → 0,45 | Cresce até ~92% da área visível; raio de 24 → 16; sombra sobe; véu de 0 → 5% | Altura × 2,2, da base para cima, com onda da esquerda para a direita | Números de 28 → 44 px (crossfade em 2 degraus); rótulos sobem | O "Pergunte à Nina" desce e some (opacidade e 12 px) |
| 0,45 → 0,80 | Fica parado (preso) | Param | Embaixo de cada barra entra o bloco de métricas da etapa (conversão, tempo, custo), por `clip-path` de baixo para cima, em onda | As quedas se abrem: a área hachurada (ou o desenho da queda) ganha largura e mostra "31 saíram · 19 perdidos · 12 sem resposta"; aparece o título "O funil, etapa por etapa" |
| 0,80 → 1 | Encolhe para o topo e vira a faixa do índice (altura de ~72 px); véu de 5 → 0; sombra cai | Deitam e viram as mini barras dos chips | Os números diminuem para o tamanho do chip; as métricas somem | As quedas viram setas pequenas entre os chips; aparece o chip "Para onde foram os que saíram" |

---

## 8. O detalhamento: um capítulo por etapa

**Ordem:** Novo, Em qualificação, Qualificado, Em negociação e Ganho, mais o capítulo **"Para onde foram os que saíram"** (Perdido e sem resposta).

**Cada capítulo tem um cabeçalho:**
- o nome da etapa, grande;
- uma frase de leitura sobre a etapa, montada pela fundação a partir dos números (texto de apoio, não fala da Nina). Exemplo: "Dos 152 que chegaram em Em qualificação, 88 avançaram (58%). Quem sai, sai mais por falta de resposta.";
- se "a Nina pode mover para cá", um selo discreto.

**As métricas da etapa** (as mesmas de `EtapaFunil`), em blocos:
- **Fluxo:**
  - Chegaram;
  - Avançaram, com a conversão para a próxima;
  - Ainda estão;
  - Abandonaram (Perdido × sem resposta).
  - Mostre o fluxo como uma mini cascata ou um diagrama de entradas e saídas.
- **Tempo:** a mediana do tempo na etapa, e o "parados há mais de 7 dias" de agora.
- **Trabalho:**
  - mensagens recebidas e enviadas na etapa;
  - quem moveu para a próxima (a Nina × a equipe, em barra dividida);
  - passados para a equipe nesta etapa.
- **Custo** (admin): o custo da Nina na etapa e o custo por lead que chegou.
- **Entradas por dia na etapa:** um gráfico de barras pequeno do período.

**"Agora nesta etapa"** (de `useExemplo()`, igual ao Kanban): a lista dos leads que estão nesta etapa agora, até 5, com `LinhaConversa` ou uma linha compacta com o avatar, o nome e o tempo na etapa. Os parados há mais tempo vão primeiro. "Ver todos no Kanban" vai para `/app/kanban`.

**O capítulo "Para onde foram os que saíram":**
- os perdidos por etapa de origem, num gráfico de barras horizontal;
- os sem resposta por etapa;
- uma frase de leitura, por exemplo: "A maior perda está entre Qualificado e Em negociação."

**Alternância de layout:** os capítulos alternam o lado do gráfico (esquerda e direita) ou usam outra variação de ritmo, para não virar uma lista monótona. O espaço entre os capítulos é generoso.

---

## 9. O resultado do período (o fim da página)

**Números grandes:**
- ganhos;
- perdidos;
- taxa de ganho;
- ciclo até o ganho (mediana em dias);
- custo por venda (admin).

**Nina × equipe:**
- autonomia;
- mensagens por origem (Nina, equipe pela plataforma, celular);
- movimentos no funil (Nina × equipe);
- passagens por motivo.

**Custo detalhado** (admin):
- **o total do período:** com a comparação e o custo por dia;
- **por tipo:** resposta × transcrição;
- **por modelo:** e provedor;
- **chamadas sem preço:** com a frase honesta "o custo pode estar um pouco abaixo do real: algumas chamadas não têm preço na tabela";
- **moeda:** sempre em US$.

**O encerramento:** uma frase de leitura, por exemplo "19 vendas no período, 3 a mais que no anterior.", e um botão "Voltar ao topo".

---

## 10. Estados

**Carregando** (ao trocar o período, a fundação simula 400 ms): esqueletos com a forma de cada cartão e do funil (`Esqueleto` do Subido). O "agora" não recarrega.

**Período sem dados** (simulação "Período vazio", ou um período personalizado sem leads):
- os cartões de período mostram "Nenhum lead chegou neste período";
- o funil mostra um vazio desenhado;
- o "agora" continua.

**Problema na IA** (simulação "Chave sem crédito"):
- a linha de resumo muda (seção 4.4) e o símbolo da Nina vai para `dormindo` (cinza);
- a Saúde fica vermelha;
- "Precisa de você" mostra as conversas paradas, com o motivo;
- o motor aparece como "parado".

**WhatsApp caiu** (simulação, ou a conexão do exemplo desconectada):
- a Saúde fica vermelha;
- a linha de resumo do WhatsApp aparece e a Nina vai para `dormindo`;
- "última mensagem recebida há 2 h".

**Atendente** (só nos testes, enquanto o papel não vier da conta): sem custo e sem chave em lugar nenhum. O cartão de custo vira "Resolvidas só pela Nina", e a Saúde perde os itens 3 e 4.

**1ª chegada do onboarding:** o Layout faz o voo e o tour. O Dashboard não se apresenta (guardas da seção 6).

**Simulações:** ficam no **seletor de versão** (seção 14), que é ferramenta de exemplo: Normal · Chave sem crédito · WhatsApp caiu · Período vazio · Carregando. (O seletor saiu em 01/11, com a aprovação da final; as simulações continuam no `ProvedorPainel`, para os testes.)

---

## 11. Celular (390 × 844) e larguras médias

**A ordem da página:**
1. o herói, com a Nina de 40 px, a saudação e a frase;
2. o seletor de período, em linha que rola na horizontal se precisar;
3. "Precisa de você";
4. os 4 números em grade de 2 × 2 (só o número, a variação e um mini gráfico pequeno);
5. "No Kanban agora";
6. "Saúde";
7. o funil.

**O funil no celular:** as etapas viram linhas horizontais, uma embaixo da outra, com a barra horizontal proporcional e a queda entre as linhas.

**A rolagem no celular:**
- **Fases:** a fase "crescer" pode ser só o cartão ocupando a largura toda.
- **Índice:** o "índice preso" vira uma fileira de chips das etapas presa no topo, abaixo do topo do celular, que rola na horizontal e acompanha o capítulo visível.
- **Capítulos:** em coluna, com o gráfico embaixo das métricas.

**Detalhes do celular:**
- o botão da Nina no celular fica em `bottom: 100px`, e a página reserva espaço para o dock (`--sb-reserva-dock`);
- nada de rolagem horizontal da página;
- alvos de toque de pelo menos 44 px.

---

## 12. Acessibilidade e formatação

**Estrutura e leitura:**
- **Títulos:** um h1 (a saudação), um h2 por seção (os cartões podem ser h3) e um h2 por capítulo.
- **Gráficos:** todo gráfico tem um texto alternativo com os números (`role="img"` com `aria-label`, ou uma tabela escondida visualmente).
- **Mudanças ao vivo:** as mudanças de estado (o período carregado, a Nina parou, uma conversa nova esperando) vão para uma região `aria-live="polite"`, uma vez por mudança. O símbolo da Nina é um botão com o rótulo "Fale com a Nina" e o estado dela ("Nina, atendendo" ou "Nina, parada").
- **Interação:** botões e links de verdade, foco visível, a ordem do Tab segue a leitura, o índice das etapas é um `nav` com `aria-current` e as dicas do "como contamos" abrem no foco e fecham com Esc.
- **Contraste:** AA em tudo, inclusive no texto sobre o cartão escuro e nos números das quedas.

**Números em pt-BR:**
- milhar com ponto (2.268) e decimal com vírgula;
- dinheiro: `US$ 47,39`;
- porcentagem sem casa decimal acima de 10% (84%) e com uma abaixo (2,4%);
- tempo: "42 s", "1 min 5 s", "3 h", "2 dias";
- datas no fuso de São Paulo (`tempo.ts` de `comum/`), nunca `toISOString()` para o dia.

---

## 13. Visual comum às 4 versões

**A identidade da plataforma (obrigatória):**
- **Casca e cores:** Subido, com os tokens `--sb-*` de `src/styles/subido.css`. Fonte `--sb-fonte` (Poppins) e `--sb-fonte-mono` para números, se combinar. Fundo `--sb-canvas`.
- **Cartões:** brancos, sem borda, com `--sb-r-card` e `--sb-sombra-card`.
- **Um único cartão escuro de contraste:** "Precisa de você", em `--sb-navy`.
- **Acento:** `--sb-azul`. Estados com `--sb-sucesso`, `--sb-atencao` e `--sb-erro` (e as versões claras).
- **Uma marca só:** a Nina e o símbolo dela. Nada de tema escuro na página inteira, nada de néon, nada de vidro.

**Os gráficos são parte do desenho:** barras com cantos arredondados, linhas finas e rótulos legíveis. As cores que precisam ser distinguidas também diferem em luminosidade.

**Movimento:** com propósito, com as curvas do Subido (`--sb-ease-*`).

**Densidade:** o resumo é denso, mas respira. Nada de texto explicativo longo nos cartões; a explicação mora no "como contamos".

**As versões A e C** também leem `docs/spec-dashboard-referencias.md`.

---

## 14. Arquitetura em código

### 14.1 Pastas
```
src/features/plataforma/dashboard/
  dados/                         ← FUNDAÇÃO (sessão principal ou workflow da fundação)
    tipos.ts                     contratos abaixo
    periodo.ts                   montar Periodo (hoje, 7d, 30d, 90d, personalizado; anterior), fuso SP
    gerador.ts                   histórico de exemplo determinístico (seção 15)
    montar.ts                    montarPainel(): agrega período + "agora" + frases
    formatar.ts                  números, dinheiro, tempo em pt-BR
    ProvedorPainel.tsx           estado do painel (período, simulação, carregando) + usePainelDashboard()
  TelaDashboard.tsx              ← FUNDAÇÃO: envolve com o ProvedorPainel e carrega a final sob demanda
  versoes/
    final/ TelaDashboardFinal.tsx (+ peças e .module.css próprios)   ← a versão aprovada em 01/11
src/routes/app/dashboard.tsx     ← mostra o TelaDashboard; um ?v= antigo é ignorado
src/test/d0-painel-dados.test.ts ← FUNDAÇÃO
src/test/d0-tela-dashboard.test.tsx ← FUNDAÇÃO: a rota (com a tela de mentira de d0-tela-falsa.tsx) e o provedor
src/test/dv-versao-final.test.tsx ← a final
```
Até 01/11 havia também `SeletorVersao.tsx` (a pílula "Versão A ▾" com as simulações), as pastas `versoes/a` a `d`, os testes `dv-versao-a` a `d`, e a rota lia `?v=a|b|c|d|final` (sem `v`, a área vazia). Tudo isso saiu com a aprovação da final.

### 14.2 Contratos (a fundação escreve; as versões só leem)
```ts
export type IdPeriodo = "hoje" | "7d" | "30d" | "90d" | "personalizado";
export interface Periodo { id: IdPeriodo; inicio: string; fim: string; dias: number; rotulo: string; rotuloComparacao: string; anterior: { inicio: string; fim: string } }
export type Sentido = "melhor" | "pior" | "neutro";
export interface Tendencia { atual: number | null; anterior: number | null; variacaoPct: number | null; sentido: Sentido }
export interface PontoDia { dia: string; valor: number }
export type MotivoHumano = /* Enums<"motivo_humano"> */;
export interface ProblemaPeriodo { id: string; quando: string; tipo: "falha_ia" | "envio" | "midia" | "conexao"; titulo: string; causa: string; acao?: { rotulo: string; para: "/app/chat" | "/app/configuracao" }; soAdmin: boolean }
export interface ResumoPeriodo {
  conversas: Tendencia; leadsNovos: Tendencia;
  recebidas: Tendencia; enviadas: Tendencia;
  enviadasPorOrigem: { nina: number; humano_tela: number; humano_celular: number };
  primeiraRespostaS: Tendencia; respostaNinaS: Tendencia; respostaNinaP90S: number | null;
  autonomiaPct: Tendencia;
  passados: { ninaPassou: number; falha: number; porMotivo: Partial<Record<MotivoHumano, number>> };
  problemas: ProblemaPeriodo[];
  series: { conversas: PontoDia[]; recebidas: PontoDia[]; enviadas: PontoDia[]; respostaNinaS: PontoDia[]; custoUsd?: PontoDia[] };
}
export interface CustoPeriodo { total: Tendencia; porConversaUsd: number | null; porGanhoUsd: number | null; previsaoMesUsd: number | null; semPreco: number; porTipo: { resposta: number; transcricao: number }; porModelo: { provedor: string; modelo: string; usd: number }[] }
export interface EtapaFunil { etapaId: string; nome: string; ordem: number; tipo: "aberta" | "ganho"; ninaPodeMover: boolean; chegaram: number; avancaram: number; aindaEstao: number; abandonaram: { total: number; perdido: number; semResposta: number }; conversaoProxPct: number | null; tempoMedianoH: number | null; custoUsd?: number; mensagens: { recebidas: number; enviadas: number }; movimentos: { nina: number; equipe: number }; passadosParaEquipe: number; entradasPorDia: PontoDia[]; frase: string }
export interface Funil { etapas: EtapaFunil[]; leadsNovos: number; ganhos: number; perdidos: number; taxaGanhoPct: number | null; cicloMedianoDias: number | null; perdidosPorOrigem: { etapaId: string; nome: string; perdido: number; semResposta: number }[]; frase: string; perguntas: { pergunta: string; resposta: string }[] }
export interface ItemSaude { id: "whatsapp" | "motor" | "cerebro" | "escuta" | "contexto" | "problemas"; titulo: string; detalhe: string; estado: "ok" | "atencao" | "parado"; acao?: { rotulo: string; para: string } }
export interface Agora {
  aguardando: { total: number; maisAntigaMin: number | null; itens: { conversaId: string; contatoId: string; nome: string; motivoCurto: string; esperaMin: number; selo: "aguardando" | "falha" }[] };
  naoLidas: { conversas: number; mensagens: number };
  comQuem: { nina: number; membros: { nome: string; n: number }[]; celular: number };
  ninaAtiva: { conversas: number; digitando: string | null };
  kanban: { etapaId: string; nome: string; tipo: "aberta" | "ganho" | "perdido"; n: number }[];
  esfriando: number;
  saude: { geral: "ok" | "atencao" | "parado"; frase: string; itens: ItemSaude[] };
}
export interface PainelDashboard { papel: "admin" | "atendente"; periodo: Periodo; vazio: boolean; resumo: ResumoPeriodo; custo?: CustoPeriodo; funil: Funil; agora: Agora; estadoNina: "acordada" | "dormindo" | "carregando"; textos: { saudacao: string; resumo: string; resultado: string } }
export type Simulacao = "normal" | "chave_sem_credito" | "whatsapp_caiu" | "periodo_vazio" | "carregando";
export function usePainelDashboard(): { painel: PainelDashboard; carregando: boolean; idPeriodo: IdPeriodo; setPeriodo(id: IdPeriodo, personalizado?: { inicio: string; fim: string }): { ok: true } | { ok: false; erro: "datas_invalidas" }; simulacao: Simulacao; setSimulacao(s: Simulacao): void; primeiraVez: boolean };
```
**Regras do contrato:**
- `custo` e todo `custoUsd` são `undefined` para o atendente, nunca 0.
- `Tendencia.atual = null` quando não há dado (período vazio).
- `variacaoPct = null` quando o anterior é 0.
- `primeiraVez` é decidido na montagem.

### 14.3 O seletor de versão (fundação; saiu em 01/11)
- **O que é:** uma pílula pequena e fixa no canto inferior direito da área de conteúdo, longe do botão da Nina, que fica à esquerda: "Versão A ▾".
- **O menu:** A · Opus com referências; B · Opus sem referências; C · Fable com referências; D · Fable sem referências; mais as **simulações** da seção 10.
- **Ao trocar:** `navigate({ search: { v } })`. O período e a simulação continuam, porque o provedor fica acima das versões.
- **Quem vê:** só no modo exemplo (sempre, nesta fase).

### 14.4 O que cada versão pode tocar
- **Só** `src/features/plataforma/dashboard/versoes/<x>/**` e `src/test/dv-versao-<x>.test.tsx`.
- **Importar livremente, sem editar:**
  - a fundação (`dashboard/dados`);
  - `exemplo/`, `papel.tsx`, `comum/`, `configuracao/leitura.ts`;
  - `src/components/nina/`, `src/components/subido/`.
- **Componentes próprios** vão dentro da pasta da versão, com prefixo de classe único (`dva-`, `dvb-`, `dvc-`, `dvd-`).
- **Se precisar de algo na fundação**, não edite: anote no relatório (`pedidos_para_a_fundacao`).

### 14.5 Ganchos para os prints e os testes (obrigatórios nas 4 versões)
A sessão principal tira os prints de cada versão no mesmo ponto da jornada, lendo estes atributos. Eles não mudam o visual.

| Elemento | Atributos |
|---|---|
| A raiz da versão | `data-dash="pagina"` e `data-dash-fase`, com a fase atual: `repouso`, `crescer`, `abrir`, `indice`, `detalhe` ou `resultado`. Muda só no limiar de fase, junto com o estado React que já existe |
| O lugar da Nina (o alvo do voo) | `data-dash="nina"` |
| Cada cartão de resumo | `data-dash="cartao"` e `data-cartao`, com um destes: `precisa`, `kanban`, `saude`, `conversas`, `mensagens`, `tempo`, `custo` ou `autonomia` |
| O cartão do funil (o mesmo elemento que se transforma) | `data-dash="funil"` |
| A seção alta do palco | `data-dash="palco"`. A variável `--p` fica **no próprio elemento**, como número de 0 a 1 (ex.: `0.4127`), atualizada a cada quadro de rolagem |
| O índice das etapas | `data-dash="indice"` |
| Cada capítulo | `data-dash="capitulo"` e `data-etapa`, com o `etapaId` (no capítulo "Para onde foram os que saíram", `data-etapa="sairam"`) |
| O resultado do período | `data-dash="resultado"` |

**Como a sessão principal usa:** acha o ancestral rolável do palco, procura o `scrollTop` que dá o `p` pedido lendo o `--p` e tira o print. Sem os ganchos, a versão não tem como ser comparada.

---

## 15. O gerador de dados de exemplo (fundação)

**Determinismo:** o gerador é determinístico (semente fixa, PRNG simples como mulberry32) e gera **leads sintéticos dia a dia** dos últimos 180 dias, para cobrir 90 dias mais o período anterior.

**Cada lead sintético tem:**
- **Datas:** a data e a hora da 1ª mensagem (padrão semanal: menos no domingo, pico de terça a quinta, das 9h às 12h e das 14h às 18h, no fuso de SP).
- **Caminho no funil:** a sequência de etapas com a hora de cada movimento e quem moveu (a Nina pode mover só para Em qualificação, Qualificado e Perdido; o resto é a equipe).
- **Fim:** Ganho, Perdido (de qual etapa), parado (sem resposta, com a data da última mensagem dele) ou em andamento.
- **Mensagens:** contagem por dia de recebidas e enviadas, por origem (Nina, tela, celular).
- **Velocidade:** os tempos de resposta (a 1ª resposta e cada resposta da Nina).
- **Passagens para a equipe:** se aconteceram, quando e por qual motivo.
- **Falhas e chamadas de IA:** as falhas (raras) e as chamadas de IA, com o custo em US$ por resposta (entre US$ 0,004 e US$ 0,03, conforme o modelo), a etapa em que o lead estava e o modelo.

**Calibragem do padrão de 30 dias** (faixas, não valores fixos):
- **Leads:** novos 160–200; conversas 200–250.
- **Mensagens:** recebidas 2.000–2.600; enviadas 2.100–2.700. As enviadas são cerca de 90% Nina, 8% equipe pela tela e 2% celular.
- **Velocidade:** 1ª resposta mediana de 30–60 s; a Nina responde em 12–25 s de mediana, com p90 de 50–80 s.
- **Atendimento:** autonomia de 70–85%; passados 25–40, mais falhas 3–8.
- **Funil:** taxa de ganho de 8–12%.
- **Custo:** US$ 35–60 no período; 2–5 chamadas sem preço; 3 problemas no período.
- **Números com cara de real:** nenhum "redondo bonito" (nada de 200, 50%, US$ 40,00).

**Invariantes (testadas):**
- **No funil:**
  - `chegaram = avançaram + abandonaram + aindaEstao` em toda etapa aberta;
  - o funil é monótono (quem chegou a uma etapa chegou às anteriores);
  - `ganhos` = chegaram do Ganho;
  - `perdidos = Σ perdidosPorOrigem.perdido`.
- **No custo:**
  - a soma do custo por dia = o custo total;
  - a soma do custo por etapa + o custo de leads de fora da coorte = o custo de resposta do período (a diferença é explicada na tela do admin);
  - `porTipo.resposta + porTipo.transcricao` = total.
- **No resto:**
  - as séries por dia têm um ponto por dia do período (inclusive zeros);
  - as porcentagens batem com as contagens;
  - trocar o período mantém tudo coerente;
  - nada depende da hora do dia de forma que o teste fique instável: os testes passam um `agora` fixo.

**"Agora"** sai de `useExemplo()` com as funções que já existem: `estaAguardando`, `estaEsfriando`, `nivelFrio`, `ninaAtivaAgora`, `etapasVisiveis`, `conexaoAtiva`, `seloDaConversa` e `ultimaMensagem` de `exemplo/`, e `lerWhats`, `lerCerebro` e `lerEscuta` de `configuracao/leitura.ts`.

**Simulações:** a fundação aplica as simulações por cima: "chave sem crédito" põe 4 conversas paradas e a hora em que parou; "WhatsApp caiu" deixa a conexão desconectada e a última mensagem há 2 h.

---

## 16. Testes e critérios de aceite

### Fundação
- `d0-painel-dados.test.ts`:
  - todas as invariantes da seção 15, nos 4 períodos e num personalizado;
  - o atendente sem custo;
  - o período vazio;
  - a virada de dia no fuso de SP (um `agora` às 00:30 e às 23:30);
  - as linhas de resumo e o `estadoNina` nos 5 estados;
  - as datas inválidas do personalizado.
- `d0-tela-dashboard.test.tsx` (desde 01/11):
  - `/app/dashboard` abre a tela, com o h1 que a casca foca e a raiz da área;
  - sem a área vazia e sem pílula de versão ou de simulação;
  - um `?v=` antigo é ignorado.
- `bunx tsc --noEmit -p .` limpo nos arquivos da fundação.

### Cada versão
- `dv-versao-<x>.test.tsx` (jsdom, sem `IntersectionObserver`):
  - renderiza sem erro;
  - o h1 é a saudação;
  - "Precisa de você" mostra o total do `useExemplo`;
  - "Abrir no Chat" leva a `/app/chat`;
  - o funil tem 5 etapas com os números da fundação;
  - o índice das etapas existe e leva aos capítulos;
  - trocar o período muda os números;
  - **ver como atendente: nenhum "US$" na página inteira**;
  - movimento reduzido: sem voo, o símbolo já está no lugar;
  - o `#nina-gatilho` fica escondido enquanto o Dashboard está montado e volta ao desmontar (teste com um botão falso com esse id);
  - clicar no símbolo da Nina clica no `#nina-gatilho`;
  - período vazio e chave sem crédito mostram os textos da seção 10;
  - os ganchos da seção 14.5 estão no lugar (no jsdom, o `--p` pode ficar parado).
- `tsc` limpo nos arquivos da versão.
- Se o `tsc` acusar erro só em arquivos de outras sessões, relate e não mexa.
- A versão não calcula nenhum número: tudo vem de `usePainelDashboard()`.

### Sessão principal (depois dos workflows)
- a suíte inteira e o `tsc`;
- os prints no navegador (vite dev só em 127.0.0.1 e Chromium headless, se o Davi autorizar):
  - 1440 × 900 parado;
  - o voo no meio (500 ms);
  - o fim da apresentação;
  - a rolagem em p = 0,3, 0,6 e 1;
  - um capítulo;
  - o resultado;
  - 1280 × 800;
  - 390 × 844;
  - o atendente;
  - a chave sem crédito;
- uma rodada de revisão com os prints;
- a escolha do Davi.

---

## 17. Execução

1. **Fundação** (depois do "ok" do Davi):
   - 1 agente faz `dashboard/dados/**`, o `TelaDashboard`, o `SeletorVersao`, a rota e os testes d0 (Opus high);
   - 1 revisor contra este contrato (Opus xhigh);
   - 1 corretor (Opus high).
2. **4 workflows em paralelo, um por versão.** Cada um tem:
   - o construtor (modelo da versão, esforço max);
   - 3 revisores (Opus xhigh):
     - o de **design e composição** (seções 5, 8, 9, 11 e 13, e a Nina como parte da grade);
     - o de **movimento e transição** (seções 6 e 7 inteiras, principalmente a régua da 7.4: continuidade, coreografia em camadas, desempenho e nada cafona);
     - o **funcional, de dados e acessibilidade** (seções 3, 4, 10, 12, 14 e 16);
   - o corretor (o mesmo modelo do construtor, esforço high);
   - a checagem (Opus medium), com os testes e o `tsc`.
   - A e C recebem também `docs/spec-dashboard-referencias.md` e os 4 prints; B e D não.
3. **Sessão principal:**
   - os prints das 4 versões;
   - a revisão com os prints (1 revisor e 1 corretor por versão);
   - a apresentação ao Davi.
4. **Agentes:**
   - podem ler o repositório, editar só os arquivos deles e rodar `bun run test` e `bunx tsc --noEmit -p .`;
   - sem MCP, git, servidor, instalação, ssh, docker nem banco;
   - o relatório fecha com `acoes_com_efeito`.

---

## 18. Riscos, armadilhas e o que fica anotado para depois

**Dependências e arquivos de outras sessões:**
- **Os dados de exemplo e as peças comuns são de outra sessão**, que ainda não commitou. O commit do Dashboard só pode ir depois do dela, ou junto, com o OK do Davi.
- **Testes de outra sessão que contam com o Dashboard vazio:** `c5-plataforma.test.tsx` (as áreas vazias e o atalho do Dashboard), `f3-arvore-rotas` e `app-routing`. A sessão principal ajusta só as linhas do Dashboard, na integração, depois de conferir que ninguém está mexendo neles.
- **Textos que vão ficar desatualizados** e cabem à sessão das telas ou a uma rodada futura:
  - o atalho "Como estão meus leads hoje?" (`atalhos.ts`), que diz que o Dashboard está vazio;
  - o tour (`tour.ts`);
  - o vazio do Dashboard em `areas.ts`.

**Divergências na tela:**
- **O rodapé do menu ("WhatsApp conectado")** lê o onboarding, não o exemplo, e pode discordar do cartão de Saúde quando a simulação derruba o WhatsApp. Fica anotado para a sessão das telas.

**O que o banco não tem (para quando ligarmos):**
- Não existe batimento do worker. O "A Nina respondendo" de verdade precisa de dado novo (por exemplo, a última passada do Job), por migration.
- Hoje a função `dashboard()` só dá totais. Precisariam de funções novas:
  - série por dia;
  - mensagens por origem;
  - tempo da Nina por resposta;
  - autonomia;
  - funil com "ainda estão", "abandonaram" e o tempo na etapa;
  - custo por dia, por etapa, por tipo e por modelo;
  - problemas;
  - saúde dos webhooks.
- O custo de transcrição não se liga a uma conversa (`rodada_id` nulo), então o custo por conversa e por etapa cobre só as respostas.
- O custo do onboarding não é gravado hoje.

---

## 19. Respostas do Davi (30/10/2026)
1. **As definições da seção 4:** aprovadas.
2. **As duas fontes de exemplo:** aprovadas. O "agora" vem do `useExemplo()`, e o período vem do gerador do Dashboard.
3. **"Pergunte à Nina" no funil:** aprovado, com respostas montadas a partir dos números, sem IA.
4. **Prints no navegador local:** aprovados (vite em 127.0.0.1 e Chromium headless).
5. **Pedidos extras:**
   - a Nina é parte da composição e não fala (seções 1, 5.2 e 6);
   - a transição do funil tem de ser "muito foda, nada cafona" (seção 7.4).
6. **Definições de número (confirmadas depois da revisão da fundação):**
   - a variação da autonomia aparece em pontos ("+1 ponto"), pela função `variacaoDe` da fundação;
   - a previsão do custo do mês conta os dias corridos com a fração de hoje e fica vazia antes de 3 dias de mês;
   - o funil do período anterior é lido como estava na mesma idade (os 30 dias anteriores como estavam há 30 dias), para não favorecer o passado, que teve mais tempo para fechar;
   - o atendente lê os problemas da IA em texto neutro ("A Nina parou: problema na IA · o admin já pode ver na Configuração"), sem falar de chave nem de crédito.
