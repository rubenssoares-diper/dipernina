# Spec: telas da plataforma da Nina (front primeiro)

As perguntas foram fechadas pelo Davi em 29/10/2026, em 3 blocos. As telas são as 7 áreas que já existem: Chat, Contatos, Kanban, Dashboard, Contexto, Configuração e Equipe (`src/routes/app/*.tsx` e `src/features/plataforma/`). O visual de cada tela vem do Davi e ainda vai ser descrito; esta spec guarda as regras.

## Decisões do Davi

**Bloco 1: as telas antes do banco**
1. **Dados de exemplo.** As telas mostram dados fictícios, todos num arquivo só e no mesmo formato das tabelas e funções do banco. Cada tela tinha o selo "Exemplo" visível; em 30/10 o selo saiu do topo de todas as telas (ver "Topo sem o modo exemplo e Kanban"). Ligar ao banco depois é trocar só a fonte.
2. **Botões funcionam na tela.** Mandar mensagem, assumir, devolver, mover o card, editar etc. mudam o exemplo em memória. Recarregar volta ao começo. Nada vai para o banco.
3. **Direto no código.** As telas sem desenho vão direto para o código, no estilo Subido e com os padrões do mockup F. O Davi aprova pelos prints em 2 larguras (computador e celular) antes do commit.
4. **"Ver como: admin / atendente".** O seletor só existe no modo exemplo. O atendente não vê a Configuração, o custo de IA nem o convite da Equipe. Confirmado em 30/10: a Configuração some do menu do atendente, e o tour pula essa parada para ele. Ainda em 30/10, o seletor saiu do topo: o exemplo fica sempre como admin, e a visão do atendente volta quando ligarmos ao banco, com o papel vindo da conta.

**Bloco 2: Chat, Kanban e Contatos**
1. **Responder sem assumir.** O atendente pode responder sem clicar em "Assumir": mandar a mensagem tira a Nina da conversa (o banco já faz isso), e a tela avisa "Você assumiu a conversa".
2. **Devolver para a Nina.** Qualquer membro pode devolver. Cada um só assume para si: não há passar a conversa para outro atendente na v1.
3. **Mover o lead.** O atendente move o lead para qualquer etapa, inclusive Ganho e Perdido.
4. **Apagar contato.** Só o admin apaga, com confirmação. Leva junto a conversa e as mídias e fica registrado na auditoria.

**Bloco 3: Dashboard, Contexto, Configuração e Equipe**
1. **Dashboard.**
   - Período padrão: os últimos 30 dias, com hoje.
   - O grupo medido são os leads cuja 1ª mensagem caiu no período (coorte).
   - Números desse grupo:
     - leads novos;
     - quantos chegaram a cada etapa;
     - ganhos e perdidos;
     - tempo até a 1ª resposta, de qualquer origem: Nina, tela ou celular;
     - quantos a Nina passou para humano.
   - O custo de IA conta pela data do gasto, e só o admin vê.
   - É o que a função `dashboard(p_inicio, p_fim)` já devolve (0002).
2. **Contexto.** Só o admin edita. Cada salvamento vira uma versão nova, com a lista de versões e "Restaurar". O atendente só lê.
3. **Configuração.** Só o admin troca o WhatsApp e o cérebro, reaproveitando os cartões e as animações do onboarding.
4. **Equipe.**
   - O admin convida pelo e-mail, escolhendo o papel. A pessoa recebe um link para criar a senha.
   - O admin desativa membros e troca o papel.
   - O banco impede ficar sem admin.

**Revisão com prints (30/10/2026)**
1. **Responder numa conversa que está com outra pessoa.** A conversa continua com ela, como o banco já faz. A faixa avisa, e para pegar a conversa existe o botão "Assumir de <nome>".
2. **Custo de IA em US$**, como os preços de IA do banco.
3. **Peças de demonstração do protótipo ficam fora do app:** o menu "Simular", o roteiro em que a Nina conversa sozinha no Chat e os esqueletos de carregamento. Os esqueletos entram quando ligarmos ao banco. A Nina ao vivo do Kanban fica, porque ela é o próprio desenho do Kanban 2; o botão de pausa saiu depois (ver abaixo).

Premissas da mesma revisão, que seguem os protótipos escolhidos:
- o título "Kanban" fica só para o leitor de tela e para o tour;
- entre 900 e 1279 px, a ficha do Chat abre presa à coluna da conversa, sem cobrir o bastão.

**Topo sem o modo exemplo e Kanban (30/10/2026, respondido na sessão do Kanban)**
1. **O selo "Exemplo", o "Ver como" e o "Pausar a simulação" saem do topo de todas as telas**, no computador e no celular. O exemplo fica sempre como admin. A visão do atendente volta quando ligarmos ao banco.
2. **Kanban, Chat e Contatos ocupam a largura inteira** (o Chat entrou junto, na rodada 2 dele, com a resposta "Largura toda" do Davi; os Contatos em 31/10, com "a página não tá ocupando o tamanho total"). As outras telas continuam com o limite de 1.344 px.
3. **A Nina ao vivo do Kanban continua, sem botão de pausa.** Ela roda o roteiro uma vez, em pouco mais de 1 minuto, e espera sozinha enquanto a pessoa usa um menu, arrasta um card ou edita as etapas.
4. **A gaveta do lead cresce até o menu lateral**, nunca menor que 1.120 px.

Premissas do Kanban na mesma rodada:
- o nome fica ao lado da bolinha de 48 px, com o "No WhatsApp" embaixo; o telefone e a 1ª mensagem ficam abaixo dos dois;
- o topo da conversa fica só com a situação, o "Assumir" ou "Devolver" e o X; no celular, o nome continua no topo da conversa;
- a etapa vira um menu igual ao do "Filtro", com a bolinha da cor da etapa, e as opções incluem Ganho e Perdido;
- sai o texto "Nesta demonstração, só o exemplo muda." da caixa "Editar etapas";
- a etapa aberta como chat usa as mesmas peças da gaveta.

## Fica para quando ligarmos ao banco
- **"Atualizado hoje, 14:41" no resumo da Nina:** precisa de uma coluna nova, `resumo_nina_em` em `contatos`.
- **Gravar o onboarding:**
  - conexão e chave ao validar, pelo `salvarConexao` e pelo `salvarChaveIA` da mensageria;
  - Contexto ao confirmar;
  - `onboarding_concluido_em` ao chegar na plataforma;
  - quem faz o onboarding (proposta: só o admin, e o "concluído" vale para a empresa).
- **Conector do Lovable:** a mensageria não tem adaptador para ele. Proposta: tirar do onboarding.
- **Promessas falsas e divergências com o servidor:**
  - o texto "a chave fica guardada com segurança";
  - "Atendimento: Ativo";
  - o endereço do webhook da Meta;
  - o App Secret da Meta, que o servidor exige.
- **A Nina não desfazer o que um humano fez:**
  - não tirar o lead de Ganho, de Perdido ou de uma etapa escolhida por um humano;
  - só preencher campo vazio do contato.
- **O "lido" no WhatsApp** quando o atendente abre a conversa.
- **Funções que faltam no banco ou no servidor:**
  - convidar, desativar e trocar o papel de membro;
  - apagar contato;
  - gravar `configuracao`;
  - realtime das etapas.
- **Risco aberto:** se o e-mail de convite funciona no Lovable Cloud.

## Premissas
- **O que não muda:**
  - o onboarding fica como está, guardado só na aba;
  - as 7 áreas e a ordem do menu continuam para o admin, e o atendente não vê a Configuração;
  - o tour se ajusta à visão do atendente e pula a Configuração.
- **Exemplos fictícios:** nenhum número de exemplo vale como número de negócio.
- **Arquivos da outra sessão:** nada toca no banco, em `src/features/mensageria/`, em `src/routes/api/` nem no `routeTree.gen.ts` à mão.
- **Peças do Subido:** vêm de `/work/projeto-subido`, só copiando, nunca mexendo lá: Tabela, Busca, Folha, Lista, Numero e Paginacao. As que usam `next/link` são adaptadas ao TanStack Router.
- **Testes que vão mudar:** `c5-plataforma.test.tsx:254` e `c5-vistas.test.tsx:282-315` hoje exigem as áreas vazias e só para leitura. Eles mudam junto com as telas.

## Telas (o Davi descreve)

**Caminho de cada tela** (decisão do Davi em 29/10/2026, no lugar do item 3 do bloco 1):
1. 3 protótipos interativos no quadro "Nina: plataforma" (https://claude.ai/artifact/K7EEejbBKtLyqkYZaGx4Dg, da conta atual; o antigo, NKRNHSq5j5gwJNTk1eQiGJ, é da outra conta);
2. o Davi escolhe ou mistura;
3. só a escolhida vai para o código, com prints para aprovar.

Os briefings dos protótipos estão no scratchpad da sessão, em `mockups-plataforma/regras/`.

### Escolhas do Davi (30/10/2026)

Os protótipos escolhidos estão copiados em `docs/mockups/plataforma/`. São a especificação visual e de comportamento para o código, não código final, como o F foi para o onboarding. Abrem no quadro ou localmente: baixe o `artifact-type/dc-runtime.js` do quadro como `support.js`, deixe na mesma pasta e abra por `file://` (ver a memória "Prints na VM").

| Tela | Escolha | Arquivo | Ajustes que vão junto para o código |
|---|---|---|---|
| Chat | **Chat final** (a C com a lista e as mensagens da A e as 4 mudanças do Davi) | `Chat-Final.dc.html` | Em 1280 px, o nome na ficha quebra em 2 linhas: usar uma linha com reticências. |
| Kanban | **Kanban 2 · Sala de controle**, rodada 2 (menos poluída) | `Kanban-2.dc.html` | Os nomes ficam muito cortados por causa do botão de mover em cada card. O selo do avatar cobre parte das iniciais. A busca corta o texto de exemplo. |
| Contexto | **Pendente:** o Davi escolhe entre o 4A, o 4B e o 4C, a 3ª tentativa, feita a partir da imagem de exemplo dele. As três estão no quadro, depois do 1A, do 1B e do 1C | — | — |
| Configuração | **Configuração 3 · O caminho da mensagem** | `Configuracao-3.dc.html` | Zernio, Z-API e Evolution recebem o webhook sozinhos (ver "Depois do remix" no `CLAUDE.md`); só a Meta mostra o endereço e o token para colar. |
| Contatos | **Pendente:** o Contatos 1 foi parado em 30/10. O Davi escolhe entre o 4 (fiel ao layout da referência de CRM) e o 5 (o mesmo layout com a história do 1). Os dois estão no quadro, depois de 2 rodadas de revisão com prints | `Contatos-1.dc.html` (o parado) | O custo por capítulo é só do admin. |
| Dashboard | **Nenhuma.** O Davi achou as 6 opções muito ruins e vai refazer de perto com a sessão. | — | As definições dos números (bloco 3, item 1, e as 4 propostas) continuam valendo até ele mudar. |
| Equipe | **Equipe B · Quem está atendendo agora** (01/11) | `Equipe-B-Atendendo.dc.html` | Spec e ajustes em `docs/spec-equipe.md`. |

- **Chat:**
  - 3 colunas: a lista de conversas, as mensagens e o lead;
  - todas as funções: áudio, anexo, emoji, citação, situação da mensagem, assumir e devolver;
  - opções A fiel à referência do Airbnb, B inspirada e C livre.
  - **Escolha do Davi (29/10):** a C ("torre de controle" com o bastão Nina ↔ pessoa), com 4 mudanças:
    1. o cabeçalho da lista limpo, só com a busca e um botão de filtro que abre um menu;
    2. o bastão menor;
    3. o nome ao lado da foto na ficha;
    4. a lista de conversas e a área das mensagens com o desenho da A.
  - **Premissas:**
    - no celular, a conversa ocupa a tela cheia;
    - qualquer pessoa assume de outra, ficando com a conversa para si;
    - reagir não tira a Nina;
    - a resposta pelo celular fica sem responsável.
  - **Resultado:** `Chat-Final.dc.html`.
- **Kanban:**
  - o card é a conversa, com as últimas mensagens;
  - o clique abre uma gaveta, com as infos à esquerda e o chat maior à direita;
  - as ideias do Davi:
    - expandir o card no hover;
    - a etapa que vira chat;
    - "ativo agora" (a Nina trocou mensagem nos últimos 5 min);
    - o card esfria quando o lead passa de 24 h sem responder;
  - 3 opções livres.
- **Contexto:**
  - o símbolo da Nina voa do canto para o centro e se liga aos 8 campos e aos itens livres, que acendem quando têm conteúdo;
  - texto, arquivo e link por campo;
  - as versões, com restaurar;
  - 3 opções livres;
  - os anexos por campo ainda não existem no banco.
- **Configuração:**
  - visual da mesma família do onboarding;
  - 4 blocos: WhatsApp, cérebro, escuta de áudio e ritmo;
  - trocar reabre os cartões e as animações do onboarding;
  - 3 opções.
- **Contatos:**
  - o perfil de cada contato, com o histórico, as mensagens, as mídias e os eventos;
  - 3 opções.
- **Dashboard:**
  - o "Reporte da Nina": ela vai para o centro e os dados surgem dela;
  - rolando a página, o funil se monta etapa por etapa, com o reporte de cada uma;
  - 6 opções (5 no Opus e 1 no Fable), todas recusadas em 30/10.
- **Equipe:** 2 opções no quadro (A Lista limpa e B Quem está atendendo agora), em 1440 e 390 px. O Davi escolheu a B em 01/11; regras, ajustes e plano em `docs/spec-equipe.md`.
