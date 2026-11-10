# Fresh Start

Projeto criado no Lovable com o Lovable Cloud (o Supabase gerenciado pelo Lovable). Ele vai servir de base para remix: a estrutura do banco existe só como migration, e o que só dá para configurar no painel do Lovable fica anotado em "Depois do remix", no fim deste arquivo.

Stack: TanStack Start (React 19 com renderização no servidor), Vite, Tailwind 4, React Query, Supabase pelo Lovable Cloud. As migrations são do Drizzle e o Lovable é quem as cria.

## Lovable e git

- O Lovable sincroniza com o GitHub nos dois sentidos, uma branch por vez; neste projeto, a `main`. Não troque a branch sincronizada no Lovable sem o Davi. Commit em outra branch só aparece no Lovable depois do merge na `main`.
- Commit que chega na `main` aparece no editor e na prévia do Lovable. Push não publica o site: publicar é pelo botão no Lovable ou por `deploy_project`, com OK do Davi.
- Nunca force-push, rebase, amend nem squash em commit que já está no GitHub (ver `AGENTS.md`). Para desfazer, use um commit de revert. Se o Lovable mostrar "Lovable and GitHub have diverged", pare e avise o Davi.
- Antes de puxar a `main`, rode `git status`; se houver mudança que não é desta sessão, pergunte ao Davi. Puxe com `git pull --ff-only` e tempo limite; se falhar, pergunte.
- Branch separada só com OK do Davi e numa worktree, nunca trocando a branch desta pasta.
- Só suba para a `main` código que passa no build e nos testes. Antes de todo push, rode `git log origin/main..HEAD --format='%h %an %s'`, mostre ao Davi os commits que não são desta sessão e peça OK. Commit com `git commit -F <arquivo> -- <caminhos>`.
- Projeto original (o modelo): "Fresh Start", id `ec285016-f239-4246-b75a-fe8a64993756`, workspace "Rafael's Lovable Workspace" (`XKxBO8Jby8EpewemiK4Y`), repositório `Dev-viverdeia/fresh-start`. Em cada sessão, antes da primeira chamada ao conector do Lovable, confirme com o Davi o id do projeto e o do workspace. Nunca procure o projeto pelo nome (existe um "Fresh Start Project" parecido no mesmo workspace).

### Quem faz o quê

| O quê | Onde | Como chega no Lovable |
|---|---|---|
| Telas, componentes, rotas | Aqui, em `src/` | Commit e push na `main` |
| Lógica de servidor (funções de servidor, rotas de API, webhooks) | Aqui, em `src/`, com `supabaseAdmin` (`client.server.ts`) ou `requireSupabaseAuth` (`auth-middleware.ts`) | Commit e push na `main` |
| Estrutura do banco | SQL escrito aqui, aplicado pelo agente do Lovable | O agente aplica, grava a migration em `drizzle/migrations/` e faz o commit |
| Edge function | Escrita e publicada pelo agente do Lovable | Pedido com OK do Davi |
| Tarefa agendada | O agendamento é pedido ao agente do Lovable; o código chamado pode ficar em `src/` (rota protegida por `cron-auth.ts`) | Pedido com OK do Davi, depois do push |
| Segredos (chaves de API) | O Davi cadastra em More → Settings → Secrets ou no campo seguro que o agente do Lovable abre no chat | Nunca mandar valor de segredo pelo `send_message` nem pelo repo. Nomes com `SUPABASE_` e `LOVABLE_` são do Lovable |

- `supabaseAdmin` ignora as regras de acesso por linha (RLS). Carregue só dentro do handler do servidor (`const { supabaseAdmin } = await import("@/integrations/supabase/client.server")`); import no topo só em outro arquivo `.server.ts`, nunca em rota nem em `*.functions.ts`, que vão para o navegador.
- `SUPABASE_SERVICE_ROLE_KEY`, `LOVABLE_CRON_SECRET` e `LOVABLE_API_KEY` só existem no ambiente do Lovable: o que depende delas se testa na prévia do Lovable, depois do push. `requireSupabaseAuth` roda localmente com o `.env`, mas exige login com usuário de teste no banco de produção.
- O `.env` fica versionado: o Lovable precisa dele para a prévia e o build. Ele só tem valores públicos (URL, chave publishable, ids). Nunca o ponha no `.gitignore`, nunca o apague e nunca grave segredo nele.
- Não editar à mão arquivos gerados pelo Lovable: `drizzle/` (inclusive `drizzle/schema.ts`), `drizzle.config.ts` (se aparecer), toda a pasta `src/integrations/supabase/`, `src/routeTree.gen.ts`, `.env`, `supabase/config.toml` e `.lovable/`.
- Não crie `supabase/migrations/` nem `supabase/functions/` aqui: o git não aplica migration nem publica edge function. O SQL escrito por agente vai na spec ou num arquivo do scratchpad, e a sessão principal manda ao agente do Lovable.

## Banco e remix

O remix copia o código, a estrutura do banco e a configuração de login. **Não** copia: os dados, os usuários do app, os arquivos do Storage, os segredos cadastrados à mão (os automáticos `SUPABASE_*` e `LOVABLE_*` são recriados), o domínio, os colaboradores, a ligação com o git (a cópia ganha outro repositório), os conectores, a publicação (a cópia nasce não publicada), as versões de antes do remix e, salvo opção marcada, as instruções do projeto. No remix de teste (item 11), a estrutura veio copiada do banco, sem rodar as migrations, e os arquivos de `drizzle/migrations/` não vieram. Mesmo assim, as migrations são a única fonte da verdade do banco do original. O que a cópia precisa e não recebe, ela refaz sozinha no primeiro acesso, pela `preparar_copia()` (migration 0021).

**Nunca ligar o Payments do Lovable neste projeto:** projeto com pagamentos ligados não pode mais ser remixado. Pagamento entra só no projeto remixado.

1. **Nada direto no banco.** Nenhuma mudança de estrutura pelo editor de SQL, pelo `query_database` nem pelo painel do Lovable (Storage, editor de tabelas), nem com OK. Nenhuma escrita de dado por SQL: dado de teste entra e sai pela tela do app.
2. **`query_database` só com SELECT puro:** uma instrução só, sem `;` no meio, sem WITH que grava, sem `FOR UPDATE`, sem chamar função que grava. Nunca leia `vault.*`. Em `auth.users`, só contagem ou colunas sem dado pessoal. Antes da primeira consulta numa tabela, consulte `information_schema.columns`.
3. **Toda mudança de estrutura passa pelo agente do Lovable**, com OK do Davi para cada envio: o SQL exato vai na mensagem, com o pedido de aplicar como migration e de não mexer em `src/`, salvo `src/integrations/supabase/types.ts`, que ele regenera.
4. **Mudança que quebra compatibilidade** (apagar ou renomear tabela ou coluna, mudar tipo, coluna obrigatória sem default): o Lovable recusa por padrão (permissão "Execute backward incompatible database migrations") ou troca por uma mudança que só acrescenta. Avise o Davi antes de mandar. Se o agente não aplicar exatamente o pedido, pare e mostre a diferença ao Davi. Nunca contorne pelo editor de SQL.
5. **Pausa do agente:** se o `send_message` voltar com `awaiting_input`, mostre ao Davi o `tool_id` e os `params` e só chame `respond_to_approval` com a decisão dele. Enquanto houver pausa pendente, não mande outro `send_message`: ele rejeita a ação pendente em nome do Davi. Pausa de segredo ou de crédito, o Davi resolve no editor do Lovable.
6. **Depois de cada mudança:** confira pelo `get_diff` (ou puxando a `main`) que surgiu um arquivo novo em `drizzle/migrations/` com o mesmo efeito do SQL pedido (o texto pode vir no formato do Drizzle) e confirme a estrutura com SELECT. A doc do Lovable só garante migration para tabela, coluna e regra de acesso; para bucket, dado inicial, trigger, função, extensão, realtime e tarefa agendada, confira se veio o arquivo. Sem arquivo, pare e avise o Davi; não refaça por outro caminho. Se o agente mexeu em algo além do banco e do `types.ts`, avise o Davi antes de seguir.
7. **Vai em migration:** tabelas, colunas, índices, constraints, RLS (ligar e as policies), funções e RPCs (com `REVOKE EXECUTE ... FROM PUBLIC, anon` quando não forem públicas), triggers, views, extensões (só as da lista que o Lovable Cloud suporta), realtime (`ALTER PUBLICATION supabase_realtime ADD TABLE ...`), as policies dos buckets do storage e todo dado que o app precisa para funcionar. Exceções (o agente do Lovable recusa, conferido em 29/10/2026): bucket do storage (a ferramenta de migration não grava em `storage.buckets`; neste projeto o servidor do app cria o bucket quando precisar) e qualquer SQL que toque o schema `vault` (segredo vai em coluna cifrada pelo servidor). Recriar função é permitido numa migration nova (`CREATE OR REPLACE`), lendo antes `pg_get_function_identity_arguments` e `pg_get_function_result`.
8. **Dado inicial** vai numa migration só dele, que possa rodar duas vezes sem duplicar (`INSERT ... ON CONFLICT (colunas) DO NOTHING`). Migration nunca grava id de usuário (`auth.users`) nem e-mail de pessoa real: o remix começa sem usuários, e o primeiro admin é criado depois (ver "Depois do remix").
9. **SQL:** fuso `America/Sao_Paulo` (no banco, `(now() at time zone 'America/Sao_Paulo')::date`; no front, nunca `toISOString()` para dia local). UPDATE sob RLS que atinge 0 linhas é falha: peça `.select('id')` e trate 0 como erro.
10. **O banco é um só:** o app local, a prévia e o site publicado usam o mesmo banco. Dado de teste leva marca clara e é apagado depois, pela tela do app.
11. **Remix de teste feito em 03/11/2026**, com OK do Davi. A cópia `nina-remix-teste-1` (id `cd8e82e4-02e1-4d39-977d-d66433ec5b70`, banco `ogoimulbzeakliwhvlbc`) foi feita com as instruções e sem o histórico, e conferida só lendo. O remix copia só a estrutura do banco: ele não roda as migrations de novo.
    - **Vem:**
      - o banco próprio (id diferente nos dois arquivos);
      - toda a estrutura de `public`: 19 tabelas com RLS, 24 policies, 68 funções, 20 gatilhos e os enums;
      - as policies do storage;
      - as extensões (pg_cron, pg_net, pgcrypto, uuid-ossp, vault);
      - nenhum usuário.
    - **Não vem:**
      - nenhum dado: nem as etapas, nem a linha de `configuracao`, nem os preços de IA. A tabela de controle `drizzle.__drizzle_migrations` vem vazia (0 de 19);
      - o gatilho `membros_primeira_conta` em `auth.users`. A função vem, o gatilho não: sem ele, a 1ª conta não vira admin;
      - as 8 tabelas do tempo real. A publicação vem vazia;
      - o agendamento do worker. Não vem nenhum cron;
      - os arquivos de `drizzle/migrations/`. A pasta e o `_journal.json` da cópia nascem vazios, e o agente da cópia numera as migrations dela a partir de 0000. O `docs/` e o `CLAUDE.md` vêm.
    - **Pacote pós-remix testado na mesma cópia em 03/11/2026**, com OK do Davi. Com a cópia publicada, uma mensagem ao agente dela (5,1 créditos) aplicou os dados iniciais, o gatilho e o tempo real como 3 migrations, e criou o agendamento do worker.
      - Conferido só lendo: 6 etapas, 1 linha em `configuracao`, 30 preços, o gatilho em `auth.users`, as 8 tabelas do tempo real e o job `nina-mensageria` ativo, chamando `https://project--<id da cópia>.lovable.app`.
      - O worker da cópia passou a gravar o sinal a cada minuto (12:41 e 12:43 UTC).
      - Depois do teste, o pacote virou a função `preparar_copia()` (migration 0021), que o próprio app chama no primeiro acesso (`docs/spec-motor-acordado.md`).
    - **Remix de teste 2, feito em 03/11/2026 com o código da 115d8f3** (OK do Davi, com as instruções e sem o histórico). A cópia `nina-remix-teste-2` (id `58524020-c0aa-42b8-9500-d871ed695594`, banco `vipehhhhiyeqxzcpgyga`) veio vazia e se preparou sozinha no primeiro pedido ao servidor dela (21:23:55 UTC), sem nenhuma mensagem no chat.
      - Conferido só lendo: 6 etapas, 1 linha em `configuracao`, 30 preços (2 da ElevenLabs), o gatilho em `auth.users`, as 8 tabelas do tempo real, o job `nina-relogio` (só SQL, de hora em hora) e nenhum outro.
      - A 1ª conta, criada pelo Davi na prévia, virou admin sozinha.
      - Ainda não testado na cópia: o toque de ponta a ponta (uma mensagem de WhatsApp acordando o motor), que precisa de uma conexão.
    - O conector não mostra login, Site URL, Redirect URLs, segredos nem edge functions: o Davi confere na tela da cópia. O Davi apaga as cópias.
    - O que fazer numa cópia está em "Depois do remix".

## Depois do remix

Passos para quem remixar este modelo. Toda feature que acrescentar segredo, conector, tarefa agendada, configuração de login, dado inicial ou passo manual atualiza a lista "Deste projeto". O remix de teste de 03/11/2026 confirmou que o remix copia só a estrutura do banco. Os dados iniciais, o gatilho da 1ª conta, o tempo real e os agendamentos não vêm, e a cópia os refaz sozinha. No primeiro acesso, o servidor chama a `preparar_copia()` (migration 0021). O motor da mensageria é acordado pelas mensagens, sem agendamento (`docs/spec-motor-acordado.md`). Nenhum passo vai ao chat do Lovable.

Migration nova com dado inicial, gatilho em `auth.users` ou tabela no tempo real também entra na `preparar_copia()`, numa migration nova com `create or replace`. O teste `src/test/banco/preparar-copia.test.ts` falha se faltar.

1. Ligue o Git na cópia: o Lovable cria um repositório novo. Trabalhe num clone separado; este repositório é só do original. Atualize neste arquivo os ids do projeto, do workspace e do repositório.
2. Confira que `.env` e `supabase/config.toml` apontam para o banco da cópia (id diferente de `gdozagykjkjxqygdfpja`). Se apontarem para o original, pare: a cópia estaria usando o banco do modelo.
3. Recadastre os segredos manuais da lista abaixo.
4. Confira o login em More → Users → Settings: métodos, Auto-confirm, Disable sign-up, regras de senha, e em Advanced, Site URL e Redirect URLs da cópia (tire as do original). Com login Google de credencial própria, autorize a URI da cópia no Google Cloud.
5. Abra a cópia uma vez (a prévia serve): o servidor prepara a cópia no primeiro acesso. Confira, só lendo:
   - 6 linhas em `etapas`;
   - 1 linha em `configuracao`;
   - 30 linhas em `ia_precos`;
   - o gatilho `membros_primeira_conta` em `auth.users`;
   - 8 tabelas na publicação `supabase_realtime`;
   - o job `nina-relogio` em More → Database → Manage → Jobs.
6. Crie o primeiro admin.
7. Publique.
8. Configure domínio próprio e domínio de e-mail, o limite de upload do Storage e a IA no workspace, se o app usar.

**Deste projeto** (atualizado em 03/11/2026):
- Segredos manuais: nenhum.
- Conectores: Google Agenda. Depois do remix, conecte a conta do responsável pela agenda no Lovable; a conexão não vem na cópia. Nina consulta a agenda principal dessa conta para sugerir horários livres. Esta etapa não cria nem reserva reuniões. Sem conexão, a disponibilidade precisa ser confirmada pela equipe. Regras e verificação: `docs/spec-agenda-google.md`.
- Tarefas agendadas: nenhuma a pedir.
  - **O worker da mensageria** (`POST /api/public/cron/mensageria`, que roda ~45 s por chamada) é acordado pelo banco: `acordar_motor`, com `net.http_post` e a chave própria de `public.motor`. Isso acontece quando chega mensagem pelo webhook e quando uma tela pede ou vê atraso. No fim de cada chamada, ele se acorda de novo enquanto houver pendência (`docs/spec-motor-acordado.md`).
  - **O relógio `nina-relogio`** é um pg_cron só de SQL, de hora em hora: `select public.manutencao_nina()`, que apaga os eventos do webhook com mais de 30 dias. O próprio app o instala na `preparar_copia()`, e ele mantém o backend fora da pausa de 7 dias do Lovable.
  - **O agendador HTTP do Lovable** não é mais preciso. Ele só se cria pelo chat (a migration o recusou em 03/11/2026), e o agendamento escrito no código não roda (teste de 03/11/2026, `docs/spec-despertador.md`).
  - **No original**, o Job `nina-mensageria` do Lovable fica até o teste real da feature e depois é apagado (decisão 4). Ligar um Job de novo continua funcionando, pela mesma rota e com a mesma senha.
- Configuração de login: a padrão, mais a Redirect URL `https://<endereço da cópia>/convite` em More → Users → Settings → Advanced. O link do convite da Equipe volta para essa rota; sem ela, a pessoa convidada não consegue criar a senha. Não ligue o "Disable sign-up": a configuração de login vai no remix, e a cópia precisa do cadastro para o 1º admin. Quem se cadastra sem convite entra, mas vê só a tela "sem acesso" até um admin convidar esse e-mail (aí ela recebe um link de acesso e cria uma senha nova).
- Dados iniciais (migration): `drizzle/migrations/0001_nina_dados_iniciais.sql` (as 6 etapas do kanban, a linha única de `configuracao` e 28 preços de IA) e `drizzle/migrations/0015_nina_voz_uso_precos.sql` (os 2 preços da ElevenLabs: a fala `eleven_multilingual_v2` e a escuta `scribe_v2`). Nem os dados nem os arquivos de migration vêm no remix (conferido em 03/11/2026). A `preparar_copia()` (0021) refaz os dois, sem mudança, no primeiro acesso da cópia. No original, a linha do motor nasce preparada (0020), e nada é semeado de novo.
- Gatilho da 1ª conta e tempo real: não vêm no remix (conferido em 03/11/2026). A função `tg_auth_primeira_conta` vem, mas o gatilho em `auth.users` não, e a publicação do tempo real vem vazia. A `preparar_copia()` refaz os dois no primeiro acesso da cópia.
- Buckets: `midias` (privado). Não vem de migration: o servidor do app cria na primeira vez que precisar. As regras de acesso dele estão em migration. Nada a fazer à mão, mas confira depois da primeira mídia que ele existe e é privado.
- Passos manuais: primeiro admin. Na cópia, a 1ª conta criada vira admin sozinha pelo gatilho `membros_primeira_conta` em `auth.users`, que a cópia cria no primeiro acesso (`preparar_copia()`). Crie a sua conta antes de publicar ou de convidar alguém. Contas que já existiam antes da migration 0000 ficam sem acesso.
- Passos manuais: onboarding. A Nina só atende depois que o admin conclui o onboarding pela tela (a função `concluir_onboarding` grava `configuracao.onboarding_concluido_em`; antes disso, `pegar_rodadas` não pega nada). Na cópia, o 1º admin passa pelo onboarding inteiro: WhatsApp, cérebro, voz e Contexto. A voz é a chave da ElevenLabs, criada em Developers → API Keys com os acessos User, Text to Speech, Speech to Text e Voices; ela é opcional ("Fazer depois") e também entra pela Configuração. Com a chave aceita, a etapa mostra as vozes da conta da ElevenLabs. A voz escolhida é gravada no "Próximo"; sem voz escolhida, a Nina responde em texto, e a voz também se escolhe depois no cartão Voz da Configuração. A chave aceita na etapa Voz também vira a chave da Escuta: o app grava uma cópia na escuta, se ela estiver vazia ou já for da ElevenLabs (docs/spec-escuta-elevenlabs.md). Na Configuração, a ElevenLabs também é opção do cartão Escuta, e cada cartão pergunta se a mesma chave vale para o outro. As vozes padrão da ElevenLabs deixam de existir em 31/12/2026, e contas criadas depois de março de 2026 não têm vozes padrão. Por isso a conta da cópia precisa ter ao menos uma voz em My Voices. As chaves de IA e de voz não vêm no remix, porque são dados cifrados com a chave do original. A voz escolhida e o modo ("Responder em áudio") ficam em `configuracao` e também não vêm (são dados): na cópia, o padrão é "Quando o lead manda áudio" e sem voz. O atendente convidado não faz onboarding.
- Passos manuais: conexões de WhatsApp. Elas não vêm no remix (são dados, e os segredos delas são cifrados com uma chave tirada da `SUPABASE_SERVICE_ROLE_KEY` do original). Refaça cada uma pelo app da cópia: Zernio, Z-API e Evolution recebem o endereço do webhook sozinhos (`https://<endereço da cópia>/api/public/whatsapp/<gateway>/<conexão>`); na Meta, cole o endereço e o token de verificação que o app mostra no painel do app da Meta. Desligue o webhook do original no provedor, se o número for o mesmo.

## Conectores

- **Lovable** (MCP oficial, `mcp.lovable.dev`): alcança todos os workspaces da conta do Davi, inclusive de clientes e terceiros. Sempre passe o id do projeto confirmado na sessão.
  - Só a sessão principal usa o conector; agente e workflow, nunca (item 8 de "Execução com agentes e workflows").
  - **Livre** (só leitura): `get_me`, `list_workspaces`, `get_workspace`, `get_project`, `list_projects` (só com o `workspace_id` deste projeto), `list_files`, `read_file`, `get_diff`, `list_edits`, `list_messages`, `get_message`, `get_database_status`, `get_project_knowledge`, `get_workspace_knowledge`, `list_workspace_skills`, `get_workspace_skill`, `list_connectors`, `list_custom_connectors`, `list_template_projects`, `list_design_systems`, `get_project_analytics`, `get_project_analytics_trend` e `query_database` com SELECT puro (item 2 de "Banco e remix").
  - **Só com OK do Davi, uma ação por vez:** `send_message` (gasta créditos; o OK vale também para o commit que o agente do Lovable faz na `main`; depois, puxe a `main`), `respond_to_approval` (com a decisão do Davi), `deploy_project`, `remix_project`, `create_project`, `initiate_project`, `import-claude-design-from-url`, `enable_database`, `set_project_visibility`, `set_project_knowledge`, `add_connector` e `get_file_upload_url` (nunca envie arquivo de fora do repo).
  - **Nunca** (o Davi faz no painel): qualquer coisa além de SELECT pelo `query_database`, `set_workspace_knowledge`, `set_folder_visibility`, `move_projects_to_folder`, `create_workspace_skill`, `update_workspace_skill`, `delete_workspace_skill` e `remove_connector`.
  - Ferramenta que não estiver em nenhuma lista, inclusive as que surgirem depois, conta como "Só com OK".
- **Supabase**: o MCP do Supabase não tem acesso ao banco do Lovable Cloud (o projeto fica na organização do Lovable). Para ler o banco, use o `query_database` do Lovable.

## Fluxo de feature

Para criar ou mudar feature (tela, função/RPC/edge, relatório, automação ou mudança de comportamento), siga este fluxo, mesmo que pareça pequeno ou esteja com pressa. Neste projeto ele substitui a skill `desenvolvendo-features` e as skills superpowers:brainstorming, writing-plans, subagent-driven-development e executing-plans. As outras do superpowers (debugging, TDD, verificação antes de dizer "pronto") continuam valendo.

1. **Perguntas** (sessão principal, xhigh). Só sobre a feature, em blocos de até ~25 linhas: veredito em 1 frase; o que já existe e vai ser reaproveitado; até 4 perguntas numeradas, cada uma com "Recomendo:" (e o porquê) e "Alternativa:" (e o custo); premissas, uma linha cada; última linha "Se concordar com todas as recomendações, responda 'ok'". Vira pergunta: regra de negócio, caso de borda, quem usa e quem vê, o que aparece, o que acontece quando dá errado, definição de número, corte de escopo quando o prazo não cabe. Vira premissa: nome de função, tabela, arquivo, biblioteca, arquitetura. Recomende só o que conferiu lendo o código ou o banco. Em geral 2 a 3 blocos fecham.

2. **Spec + plano em 1 página** (sessão principal, max; pensar mais, não escrever mais). Um arquivo que os agentes leem, com: decisões (minhas, premissas e o que fica fora); contratos (assinatura, tipos e erros; o corpo é escrito na execução); tasks em tabela (fundação ou construção, caminhos reais dos arquivos, critério de aceite que o agente roda sozinho e que dá sim ou não); execução (o que vai em paralelo, o que vai em sequência e por quê, o que é da sessão principal). Em função, RPC ou edge, o critério cobre, quando se aplicar: virada de dia, volume acima de 1.000 linhas e permissão. Feature de 1 task: o plano vai no chat, em até 12 linhas. O plano não espera a minha aprovação.

3. **Fundação** (high): contratos em código, componentes base, banco, autenticação. É a única etapa com revisão por task: 1 revisor lê o diff contra o contrato antes de a construção começar. Feature de 1 task só: a revisão final cobre.

4. **Construção** (medium, sobe só se falhar): cada agente se autoconfere contra o critério de aceite. Tela: print em 2 larguras. Função: saída esperada escrita antes do corpo e rodada em dado real, só leitura; função nova roda como SELECT puro, e a permissão se confere depois do apply.

5. **Revisão final**: 1 revisor por área tocada (banco, front, edge), em paralelo (xhigh; max no banco), depois 1 corretor (high), depois a checagem só do que foi corrigido (medium). Regra de negócio não tem revisor próprio: já está nos critérios de aceite. No máximo 2 rodadas; depois eu decido.

6. **Aplicar e entregar**, só com a revisão final fechada: migration e deploy pela sessão principal, com meu OK para cada ação, seguidos de conferência só leitura em dado real. Então eu testo (ação que grava ou avisa, só em registro de teste). Commit e push só com pedido literal.

**A regra:** nenhum código antes do meu "ok" nas perguntas. Pular etapa só com ordem explícita, e só a que eu nomear; pressa não é ordem de pular. Feature pequena = menos agentes: a sessão principal escreve e 1 revisor por área confere.
**Não fazer:** plano com código; cético no plano ou na revisão; aprovação extra além do "ok" nas perguntas.
**Banco:** mudança de banco segue o checklist do CLAUDE.md e da memória deste projeto, inteiro; onde divergirem, vale o mais estrito. Neste projeto, "aplicar migration" é mandar o SQL ao agente do Lovable e conferir o arquivo em `drizzle/migrations/` (seção "Banco e remix"). Se a construção usa tabela ou função nova, a migration da fundação vai ao agente do Lovable (com meu OK) logo depois da revisão da fundação, como exceção ao item 6, e a construção só começa depois de puxar a `main` com o `types.ts` que ele gera. Nunca edite `types.ts` à mão para compilar.

## Execução com agentes e workflows

1- Paralelo sempre. Tudo que não depende de outra coisa roda ao mesmo tempo, mesmo que seja o último passo do plano. Só espera o que tem trava de verdade: precisa do resultado de outro passo, precisa do meu OK ou mexe nos mesmos arquivos que outro passo.

2- Workflow é o padrão. Esta é minha autorização permanente para usar a ferramenta Workflow sem me perguntar antes, com ou sem ultracode ligado. Toda tarefa com 3 ou mais partes independentes, ou que precise de revisão, vira workflow. Subagente avulso só para uma peça isolada. Fazer você mesmo, sem agente, só o que se resolve em poucos comandos.

3- Sem teto. Ignore o limite padrão de 10 agentes por workflow e não limite pela cota: use quantos a tarefa pedir, rodando o máximo ao mesmo tempo, tanto os que leem e revisam quanto os que escrevem código.

4- Ficam com a sessão principal: as perguntas, o plano, a orquestração e toda ação com efeito fora do PC.

5- Modelo e effort explícitos em TODO agente. Nunca deixe herdar o modelo nem o effort da sessão.
   - Modelo: opus 5.5 em revisores e juízes; sonnet 5.5, ou opus 5.5 com effort medium, nas tarefas menos complexas.
   - Effort: o de cada etapa do fluxo acima.

6- Não fique parado: enquanto um workflow roda em segundo plano, siga com o que não depende dele. Não fique conferindo o andamento; espere o aviso de término. Se um workflow cair no meio, retome de onde parou em vez de rodar tudo de novo.

7- Dois agentes que escrevem nunca mexem nos mesmos arquivos ao mesmo tempo. Se precisarem, cada um trabalha numa worktree própria, sem branch nova (`git worktree add --detach <caminho>`), em caminho curto e com um nome por agente (`%TEMP%\wt-<tarefa>-<agente>` no Windows, `/tmp/wt-<tarefa>-<agente>` no Linux; nunca no scratchpad), e você junta no fim e remove a worktree com `git worktree remove`. Agente nunca commita: commit só com ordem literal minha.

8- Segurança, sem exceção:
   - Agente e workflow nunca recebem tarefa com servidor, ssh, scp, docker, sudo, deploy, migration ou escrita no banco, nem "só para revisar".
   - Podem ler e editar arquivos do repo e rodar comandos locais (testes, typecheck, build). Não usam nenhuma ferramenta MCP (nem Lovable, nem Supabase): a sessão principal faz as consultas ao banco e passa o resultado num arquivo do scratchpad. Todo prompt de agente diz isso por escrito.
   - Quando o repo estiver na VM do hub, esta máquina é produção: "comando local" é só teste, typecheck, lint, build e comandos de leitura (`git diff`, `git log`, `grep`, `cat`) deste repo. Instalar pacote ou subir servidor só com OK do Davi.
   - Antes de lançar, pergunte: "se este agente rodar ssh ou docker, ou escrever no banco, o que acontece?". Se a resposta não for "nada", não lance.
   - Todo agente fecha o relatório com o campo `acoes_com_efeito` (lista vazia se nada). Depois de cada workflow, olhe só as chamadas de ferramenta nos transcritos (`subagents/**/*.jsonl`, inclusive `subagents/workflows/<id>/agent-*.jsonl`), nunca o texto todo, por exemplo com `jq -r 'select(.type=="assistant")|.message.content[]?|select(.type=="tool_use")|.name+" | "+((.input.command // .input.sql // "")|tostring)'`. É alerta: ssh, scp, docker, sudo, systemctl, curl, psql ou git commit/push/pull/fetch no Bash, e qualquer chamada a ferramenta `mcp__` (inclusive execute_sql, apply_migration, deploy_edge_function, query_database e send_message).
   - Se um agente rodou algo em servidor: pare tudo, confira só lendo, me avise na hora e nunca tente de novo.

9- Ao fim de cada workflow, me diga em poucas linhas: quantos agentes rodaram, o que passou na verificação e o que ficou de fora.
