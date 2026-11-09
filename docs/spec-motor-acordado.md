# O motor acordado pelos acontecimentos: spec e plano (03/11/2026)

Objetivo: o worker da mensageria roda sem o Job do Lovable, e um remix funciona sem nenhuma mensagem no chat. Substitui o desenho recusado de `docs/spec-despertador.md` (opção 1, agendamento escrito no código: não roda no Lovable).

## 1. Decisões

**Do Davi** ("ok" às 4 recomendações e "Pode seguir", 03/11):
1. O app prepara a cópia sozinho no primeiro acesso: os dados iniciais (0001 e 0015), o gatilho da 1ª conta e o tempo real.
2. Um toque que falha é aceito. Há duas redes: cada mensagem nova acorda tudo o que está pendente, e qualquer tela aberta que veja atraso acorda o motor.
3. A Saúde e o Dashboard avisam só trabalho esperando há mais de 3 min ("A Nina está atrasada há X min"). Dia calmo não avisa. Numa cópia nova, antes da 1ª mensagem: "A Nina liga sozinha quando chegar a primeira mensagem".
4. O Job do Lovable no original fica até o teste real passar e depois é apagado. Ligar um Job de novo continua funcionando: mesma rota, mesma senha.

**Premissas:**
- **O toque:** é o banco chamando a rota do worker (`net.http_post`), pedido pelo servidor num acontecimento, nunca agendado.
  - A chave do toque é própria, criada pelo banco numa tabela fechada.
  - A rota aceita `x-nina-motor: <chave>` ou o Bearer do Lovable.
- **O endereço:** só `https://<host>`. É gravado pelo webhook (sempre o publicado) ou por uma tela fora da prévia (`ehOrigemDePrevia`).
  - A tela grava só o host que recebeu o pedido (`new URL(request.url).origin`), nunca o cabeçalho `Origin`. Um membro pode forjar esse cabeçalho, levar o toque e a chave para um host dele (revisão da fundação, achado 3).
- **Contra toque em dobro:** não sai toque se houve toque ou rodada do motor nos últimos 40 s.
  - A renovação do fim do laço (`acordar_motor(true)`) é a exceção: não olha o worker e só espera 10 s depois do último toque. Com a regra dos 40 s, o laço ocioso, que acaba em ~39 s, nunca renovava (achado 1).
- **O webhook:** responde ao gateway como hoje (a Zernio espera no máximo 5 s). O toque tem teto de 1,5 s e nunca muda a resposta.
- **O fim do laço:** o motor pede outro toque se houver algum dos casos abaixo:
  - item que fica pronto nos próximos 10 min;
  - item vencido há menos de 10 min;
  - trabalho achado no laço, com pendência sobrando.

  Item vencido há mais tempo, sem trabalho achado, não renova o toque: assim um item que nunca é pego não vira laço sem fim. A Saúde passa a mostrar o atraso.
- **A trava dos eventos:** os eventos pendentes do webhook passam a ser pegos por função com trava (`skip locked` e `pego_em` de 2 min). A tentativa é somada no banco, num comando só.
- **O relógio só de banco:** `nina-relogio`, de hora em hora (`17 * * * *`), roda `select public.manutencao_nina()`, que apaga os eventos com mais de 30 dias (a limpeza sai do motor). Ele é instalado pelo app. Pela doc do Lovable, um job agendado impede a pausa de 7 dias.
- **Original e cópia:** a migration grava a linha do motor já marcada como preparada, então o original nunca recebe dados iniciais de novo. O remix não copia dados: na cópia a linha falta, e `preparar_copia()` semeia uma vez só.
- **Dois envios no mesmo pedido ao Lovable:** um com `net.http_post` sem cron, outro com `cron.schedule` sem `net.http_post`. A recusa de 03/11 veio com os dois juntos. Se o Lovable recusar alguma parte, paro e mostro ao Davi.
- **O pacote manual:** `docs/pos-remix.sql` sai, porque `preparar_copia()` faz o mesmo. O teste dele vira o teste da função.

**Fora:** o lote (8 s e 60 s), as regras de tentativa (30 s, 3 vezes) e apagar o Job do original (decisão 4).

## 2. Contratos

**Banco:** todas as funções são `plpgsql`, `security definer`, `set search_path = ''`. O padrão é `revoke ... from public, anon, authenticated` e `grant ... to service_role`, salvo onde estiver escrito outro.

*Envio M1, `nina_motor_acordado`* (`create extension if not exists pg_net`):
- `alter table public.eventos_webhook add column if not exists pego_em timestamptz`.
- `public.motor`, uma linha só:
  - `id boolean primary key default true check (id)`;
  - `url text`: nulo ou `^https://<host>$`, até 261 caracteres;
  - `chave text not null default encode(extensions.gen_random_bytes(32), 'hex')`;
  - `url_em`, `tocado_em`, `preparada_em` e `relogio_em`, todas `timestamptz`.

  Tem RLS ligada, sem policy, e `revoke all` de public, anon, authenticated e service_role. A migration grava `insert (id, preparada_em) values (true, now()) on conflict do nothing`.
- `motor_endereco(p_url text) returns boolean`: cria a linha se faltar e grava `p_url` válido e diferente do atual. Devolve se gravou.
- `acordar_motor(p_renovar boolean default false) returns text`:
  - `'sem_endereco'`: não há url;
  - `'recente'`, sem `p_renovar`: `tocado_em` ou `configuracao.worker_visto_em` nos últimos 40 s;
  - `'recente'`, com `p_renovar`: só `tocado_em` nos últimos 10 s;
  - `'tocado'`: fez `net.http_post(url || '/api/public/cron/mensageria', '{}', {Content-Type: application/json, x-nina-motor: chave}, timeout_milliseconds := 60000)` e gravou `tocado_em`. O tempo limite cobre a passada de ~45 s, e a resposta fica registrada no pg_net.
- `motor_confere(p_chave text) returns boolean`: diz se a chave bate com a guardada.
- `motor_pendencias() returns table (proximo_em, vencido_desde, atrasado_desde timestamptz)`:
  - **Quem chama:** service_role ou membro (`authenticated`). Outro recebe o erro `sem_acesso`.
  - **Os itens:** cada um espelha as condições em vigor de `pegar_rodadas` (0006:572), `pegar_envios` (0002:732), `pegar_midias` (0002:1008) e `pegar_eventos_pendentes`:
    - conversa armada (`responder_apos`, modo nina, onboarding concluído, conexão ativa e janela de 24 h na oficial);
    - rodada `rodando`, pronta em `iniciada_em + 5 min`;
    - saída `na_fila` em conexão ativa, pronta em `coalesce(enviar_apos, criado_em)`;
    - órfã de conexão inativa, quando há outra conexão ativa;
    - `enviando`, pronta em `coalesce(status_em, criado_em) + 2 min`;
    - mídia pendente (com referência e menos de 3 tentativas, ou esgotada), pronta em `coalesce(midia_pega_em + 2 min, criado_em)`;
    - evento não processado com menos de 5 tentativas, pronto em `greatest(recebido_em + 30 s, pego_em + 2 min)`.
  - **O "pronto" nunca vem antes** da conclusão do onboarding nem da ativação da conexão. Sem isso, uma cópia nova apareceria "atrasada" logo depois do onboarding (achado 2).
  - **As colunas:**
    - `proximo_em`: o menor "pronto" ainda no futuro, de qualquer tipo;
    - `vencido_desde`: o menor "pronto" já vencido, de qualquer tipo;
    - `atrasado_desde`: o mesmo, sem os eventos.
- `pegar_eventos_pendentes(p_limite int) returns table (id bigint, gateway public.gateway, conexao_id uuid, payload jsonb, tentativas smallint)`: pega os não processados, com menos de 5 tentativas, recebidos há mais de 30 s e com `pego_em` nulo ou mais velho que 2 min. Usa `for update skip locked` e grava `pego_em = now()`.
- `falhar_evento(p_id bigint, p_erro text) returns void`: grava `erro = left(p_erro, 200)`, soma 1 em `tentativas` e zera `pego_em`. Só mexe no evento não processado.

*Envio M2, `nina_copia_sozinha`* (`create extension if not exists pg_cron`):
- `preparar_copia() returns text`: devolve `'pronta'` quando `preparada_em` e `relogio_em` existem e `relogio_em` tem menos de 1 dia. Senão:
  - cria a linha se faltar e trava com `for update`;
  - se `preparada_em` é nulo, roda os dados iniciais iguais aos da 0001 e da 0015;
  - roda sempre o `create or replace trigger membros_primeira_conta`, as 8 tabelas do tempo real e `cron.schedule('nina-relogio', '17 * * * *', 'select public.manutencao_nina()')`;
  - o `cron.schedule` fica num bloco próprio. Se ele falhar, os dados, o gatilho e o tempo real ficam, `relogio_em` fica nulo, e a chamada seguinte tenta só o relógio (achado 4);
  - grava `preparada_em` (se nulo) e `relogio_em`, e devolve `'preparada'`.

  Não lê `cron.job`.
- `manutencao_nina() returns void`: apaga `eventos_webhook` com `recebido_em` de mais de 30 dias. Tem `revoke` de public, anon, authenticated e service_role: só o dono roda, pelo cron.

**Servidor:**
- `nucleo/motor.server.ts`. Nenhuma das funções abaixo lança:
  - `acordarMotor(origem?: string | null, opcoes?: { renovar?: boolean }): Promise<"tocado" | "recente" | "sem_endereco" | "falhou">`: grava a origem válida e fora da prévia, chama `acordar_motor(p_renovar)` e tem teto de 3 s;
  - `conferirChaveDoMotor(chave: string | null): Promise<boolean>`;
  - `prepararCopia(): Promise<"pronta" | "preparada" | "falhou">`, lembrada por 1 h em cada instância;
  - `pendenciasDoMotor(): Promise<{ proximoEm: number | null; vencidoDesde: number | null; atrasadoDesde: number | null } | null>`.
- **A rota `cron/mensageria.ts`:**
  - com `x-nina-motor`, a chave decide; sem ele, `authenticateCronRequest`, como hoje (chave errada dá 401);
  - roda `prepararCopia()` junto com `marcarWorkerVisto()`;
  - depois do laço, aplica a regra de renovar o toque com `acordarMotor(null, { renovar: true })` e devolve `{ ...resumo, toque }`.
- **O webhook (`processarWebhook`):** depois de gravar um evento novo (inclusive nos caminhos 200 com pendência e 500 depois de gravar), chama `acordarMotor(new URL(req.url).origin)` com teto de 1,5 s. A reentrega duplicada não toca.
- **O ciclo:** os eventos vêm de `pegar_eventos_pendentes`, e a falha vai por `falhar_evento`. A etapa da limpeza sai, e `ResumoCiclo.limpeza` sai junto.
- **`src/server.ts`:** a 1ª requisição de cada instância chama `prepararCopia()` com teto de 2 s, sem quebrar a resposta.
- **Funções de servidor (membro):**
  - `acordarMotorPelaTela()`, com o padrão do `pedirEnvio`. A origem é `new URL(getRequest().url).origin`, nunca o `origemDoPedido` (que prefere o cabeçalho `Origin`); teste com `Origin: https://outro.exemplo`, que não pode mudar `motor.url`;
  - `pedirEnvioLogica` também toca no fim;
  - ativar conexão (`gravarConexao`, pelo `salvarConexaoLogica`) toca depois de ativar.

**Telas:**
- **A leitura:** `lerMotor(pendencias, agora, conhecido, onboardingAberto)` troca o `lerWorker`. Os estados são `ok`, `atrasado` (com os minutos, acima de 3 min de `atrasado_desde`), `aguardando` (`worker_visto_em` nulo e sem pendência), `desconhecido` (exemplo) e `onboarding`.
  - `motor_pendencias` é relido a cada 60 s e no foco, como a configuração. Só vale leitura sem erro e com menos de 2 min.
- **O conserto sozinho:** com algo vencido há mais de 60 s, a tela chama `acordarMotorPelaTela()`, no máximo 1 vez por minuto.
- **Devolver para a Nina e concluir o onboarding:** pedem o toque sem esperar, pelo `ServidorDados`.
- **Saúde:**
  - `atrasado`: título "A Nina está atrasada há X min", com o sub "As mensagens chegam, mas a resposta está demorando. A Nina já foi chamada de novo; se continuar, confira a conexão e as chaves.";
  - `aguardando`: não é aviso. O detalhe do ritmo diz "A Nina liga sozinha quando chegar a primeira mensagem";
  - nenhum texto fala mais em "agendamento".
- **Dashboard:** o item "A Nina respondendo" e a linha do resumo usam os mesmos textos (`atrasado` mostra "A Nina está atrasada há X").

**Remix (CLAUDE.md):** "Depois do remix" perde o pacote e o pedido do agendamento, e ganha: "a cópia se prepara no primeiro acesso; confira a Saúde".

## 3. Tarefas
| Id | Etapa | Arquivos | Aceite (o agente roda sozinho, sim ou não) |
|---|---|---|---|
| F1 | Fundação | M1 e M2 em `scratchpad/motor/sql/`; imitação de cron e net em `src/test/banco/supabase-imitacao.sql`, `montar.ts` e `base.test.ts` (vindas de `/tmp/wt-desp-f1`); `src/test/banco/motor.test.ts` e `preparar-copia.test.ts` (troca o `pos-remix.test.ts`) | Testes no PGlite, com M1 e M2 em `NINA_SQL_EXTRA`:<br>• cada resultado de `acordar_motor`: o pedido gravado tem url, cabeçalho `x-nina-motor` e corpo `{}`;<br>• endereço válido e inválido;<br>• `motor_confere`;<br>• `motor_pendencias`: cada tipo, cada trava (onboarding, conexão inativa, janela oficial, modo humano, mídia sem referência, 5 tentativas), `atrasado_desde` sem eventos, 1.500 linhas;<br>• `pegar_eventos_pendentes`: trava, limite, 2 min;<br>• `falhar_evento` soma 1;<br>• `preparar_copia`: na cópia imitada, fica igual às migrations; a 2ª chamada dá `'pronta'`; no original, não ressuscita etapa apagada; o cron só de SQL;<br>• `manutencao_nina`: só mais de 30 dias;<br>• permissões de cada função e da tabela;<br>• o texto dos envios não lê `cron.job`, e M1 e M2 não juntam `cron.` com `net.http_post`;<br>• a suíte inteira passa. |
| C1 | Construção | `nucleo/motor.server.ts`, `routes/api/public/cron/mensageria.ts`, `nucleo/webhook.server.ts`, `nucleo/ciclo.server.ts`, `nucleo/banco.server.ts`, `src/server.ts`, `dados/servidor.server.ts` e `servidor.functions.ts`, `nucleo/conexoes.server.ts`, e os testes | A rota aceita a chave certa, recusa a errada e continua aceitando o Bearer. A regra de renovar o toque vale nos 3 casos e não renova item vencido há mais de 10 min sem trabalho. O webhook toca nos caminhos certos, sem mudar a resposta nem passar de 1,5 s. O ciclo usa as funções novas e não limpa mais. O `server.ts` prepara uma vez. A tela só acorda o motor com membro. |
| C2 | Construção | `configuracao/leitura.ts`, `Saude.tsx`, `TelaConfiguracao.tsx`, `dashboard/dados/montar.ts`, `dados/tipos.ts`, `dados/leituras.ts`, `dados/dashboard.ts`, `ProvedorPainel.tsx`, `dados/ProvedorDados.tsx`, `dados/onboarding.ts`, e os testes c5, d0 e os vizinhos | Os 5 estados com os textos exatos. O atraso dos 3 min no limite e 1 ms depois. Nenhum "agendamento" na tela. Conserto no máximo 1 vez por minuto. Exemplo sem mudança. Devolver e concluir tocam. Print em 2 larguras da Saúde e do Dashboard nos estados `atrasado` e `aguardando`. |
| C3 | Sessão principal | `CLAUDE.md`, `docs/spec-despertador.md` e esta spec; apagar `docs/pos-remix.sql` | O "Depois do remix" sem nenhum passo no chat do Lovable. |

## 4. Execução
1. **F1**, numa worktree (`/tmp/wt-motor-f1`), com 1 revisor do banco (opus, max). Depois, M1 e M2 vão ao agente do Lovable com OK do Davi, numa mensagem só, como 2 migrations. Em seguida, puxar a `main` com o `types.ts` novo.
   - Conferir no original, só com o SELECT `select count(*) as linhas, bool_and(preparada_em is not null) as preparada, bool_and(url is null) as sem_url, bool_and(length(chave) = 64) as chave_ok from public.motor`. O esperado é `1, true, true, true`.
   - Conferir também que a migration nova traz o `insert into public.motor (id, preparada_em)`, sem o qual o original seria semeado de novo (achado 5).
   - Nunca ler a coluna `chave` nem usar `select *` nessa tabela.
   - Ao trazer a F1 para a pasta principal, apagar `src/test/banco/pos-remix.test.ts` junto com `docs/pos-remix.sql` (achado 7).
2. **C1 e C2** em paralelo, em worktrees separadas (os arquivos não se cruzam). C3 fica com a sessão principal.
3. **Revisão final:** banco (max), mensageria (xhigh) e telas (xhigh), em paralelo. Depois 1 corretor e a checagem só do corrigido.
4. **Entrega:**
   - suíte 3 vezes e build;
   - commit, push e publicação só com ordem do Davi;
   - teste real: um remix novo, sem nenhuma mensagem no chat, com a 1ª conta, o onboarding, o WhatsApp e uma resposta da Nina;
   - depois, a decisão 4.

## 5. Resultado (03/11/2026)
- **Banco:** M1 e M2 aplicados pelo agente do Lovable sem recusa, como `0020_nina_motor_acordado` e `0021_nina_copia_sozinha`, idênticos byte a byte ao testado.
- **Código:** commit 115d8f3 (48 arquivos), publicado no mesmo dia. A suíte passou 3 vezes, com 4076 testes, junto com tipos e build.
- **Revisão final:** 2 rodadas. Na 2ª, a decisão do Davi "Sim, atrasada": o atraso não é parada. O Dashboard fica em atenção com "A Nina está atrasada", a Configuração mostra "Nina, atrasada" e "Atrasada agora", e o nó do ritmo fica em atenção.
- **No original, depois de publicar:** o app instalou sozinho o `nina-relogio`, o que prova que um `cron.schedule` só de SQL dentro de função funciona no Lovable Cloud. O Job `nina-mensageria` segue como rede (decisão 4).
- **Remix de teste 2:** a cópia `nina-remix-teste-2` se preparou sozinha no primeiro pedido ao servidor, sem nenhuma mensagem no chat. Vieram os dados iniciais, o gatilho, o tempo real e o relógio, e a 1ª conta virou admin.
- **Falta:**
  - o toque de ponta a ponta: uma mensagem de WhatsApp gravando o endereço e acordando o motor. Precisa de uma conexão ativa, e o original está sem nenhuma;
  - depois dele, a decisão 4: apagar o Job do original;
  - os prints das telas.
