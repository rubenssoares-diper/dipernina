# O app liga o próprio despertador do worker: spec e plano (03/11/2026)

> Substituída por `docs/spec-motor-acordado.md`. O Lovable recusou o agendamento criado pelo banco e não roda o escrito no código (seção 5).

Objetivo: um remix sair funcionando sem ninguém pedir o Job ao agente do Lovable. Hoje o worker da mensageria (`/api/public/cron/mensageria`) só roda porque existe o cron `nina-mensageria` (pg_cron, a cada minuto), criado pelo agente do Lovable com o endereço publicado e o `LOVABLE_CRON_SECRET` desta cópia dentro do comando. O remix não traz esse cron.

## 1. Decisões

**Do Davi** ("ok" à opção C e às 4 recomendações, 03/11):
1. O app instala o despertador sozinho, na primeira mensagem que chega pelo webhook (o endereço do webhook é sempre o publicado; a prévia recusa quem chama de fora).
2. O app passa a cuidar também do despertador que já existe neste projeto: o original roda o mesmo caminho das cópias.
3. A senha do despertador é uma chave só para acordar o worker, criada pelo app; se vazar, só faz o worker rodar.
4. Se o worker ficar 3 min sem rodar, o app reinstala sozinho e a Saúde só avisa se não conseguir.

**Premissas:**
- pg_cron e pg_net estão instalados; as funções do app são do `postgres`, que pode usar `cron.schedule` (conferido em 03/11).
- O cron continua com o nome `nina-mensageria`. O app troca o comando do cron do Lovable pelo dele; se o Lovable um dia regravar o dele, o worker continua rodando (a rota aceita as duas senhas).
- O endereço só é gravado a partir de um webhook autenticado (conexão existente e aceito pelo gateway), e só `https://<host>` sem caminho.
- A chave fica numa tabela fechada (RLS ligada, sem policy, sem grant para anon e authenticated). Ela não sai do banco para a tela.
- Se o agente do Lovable recusar o cron dentro de uma função, vale o passo manual de hoje e nada piora.
- A prova final é o remix de teste (pendente no CLAUDE.md).

**Fora:** trocar o intervalo de 1 min; um gatilho por mensagem (opção B, descartada).

## 2. Contratos

**Banco (1 envio ao agente do Lovable, `nina_despertador`):**
- `public.despertador`: uma linha só (`id boolean primary key default true check (id)`), `url text`, `chave text not null default encode(extensions.gen_random_bytes(32), 'hex')`, `atualizado_em timestamptz`. RLS ligada, sem policy; revoke all de public, anon e authenticated.
- `public.tocar_despertador() returns void` (security definer, search_path ''): sem `url`, não faz nada; com ela, `net.http_post(url || '/api/public/cron/mensageria', headers {Content-Type, x-nina-despertador: chave}, body '{}')`. Revoke de public, anon, authenticated e service_role (só o cron e o garantir chamam).
- `public.garantir_despertador(p_url text) returns text` (security definer, search_path ''; só service_role): cria a linha se faltar; grava `p_url` se ela casar com `^https://[^/]+$` e for diferente; sem endereço devolve `sem_endereco`. Se o cron `nina-mensageria` não existir, ou existir sem chamar `public.tocar_despertador()`, agenda (`cron.schedule('nina-mensageria', '* * * * *', '/* nina:despertador:v1 */ select public.tocar_despertador();')`), toca na hora e devolve `instalado`. Se for o nosso e o `configuracao.worker_visto_em` estiver nulo ou com mais de 3 min, toca na hora e devolve `acordado`. Senão, `nada`.
- `public.despertador_confere(p_chave text) returns boolean` (security definer, search_path ''; só service_role): a chave guardada é igual à recebida.

**Servidor:**
- `nucleo/despertador.server.ts`: `garantirDespertador(origem: string | null): Promise<"instalado" | "acordado" | "nada" | "sem_endereco" | "falhou">`. Nunca lança: a falha vai para o log e devolve `falhou`.
- Webhook (`nucleo/webhook.server.ts`): depois de aceitar um evento de uma conexão que existe, chama `garantirDespertador(origem do pedido)`, no máximo 1 vez por minuto por instância, sem atrasar a resposta ao gateway.
- Rota do worker (`routes/api/public/cron/mensageria.ts`): aceita o cabeçalho `x-nina-despertador` conferido pelo `despertador_confere`; sem ele, segue o `authenticateCronRequest` de hoje.
- Função de servidor para a Configuração (só admin): `acordarDespertador()` → `garantirDespertador(null)`.

**Tela (Saúde):** com o worker parado há mais de 3 min, a tela da Configuração chama `acordarDespertador()` uma vez. Com `instalado` ou `acordado`, mostra que está religando; com `sem_endereco`, que o motor liga sozinho na primeira mensagem; com `falhou`, o aviso de hoje.

## 3. Tarefas
| Id | Etapa | Arquivos | Aceite (o agente roda sozinho) |
|---|---|---|---|
| F1 | Fundação | SQL no scratchpad (`despertador/sql/D1-nina_despertador.sql`); stubs de `cron` e `net` em `src/test/banco/supabase-imitacao.sql`; `src/test/banco/despertador.test.ts` | Testes no PGlite: sem endereço, instalado, nada, acordado, cron do Lovable trocado, endereço inválido ignorado, permissões (anon e authenticated não executam nem leem; service_role só o garantir e o confere), confere certo e errado, tocar sem endereço não chama. Suíte inteira passa |
| C1 | Construção | `nucleo/despertador.server.ts`, `nucleo/webhook.server.ts`, `routes/api/public/cron/mensageria.ts` e testes | Webhook autenticado chama com a origem e no máximo 1 vez por minuto; webhook recusado não chama; falha não atrasa nem quebra o webhook; rota aceita a chave certa, recusa a errada e continua aceitando o Bearer do Lovable |
| C2 | Construção | função de servidor da Configuração, `dados/configuracao.ts`, Saúde (`configuracao/leitura.ts`, `Saude.tsx`, `TelaConfiguracao.tsx`) e testes | Parado chama uma vez e mostra cada um dos 4 resultados; não parado não chama; atendente não chama |
| C3 | Construção | `CLAUDE.md` ("Depois do remix", tarefa agendada) e esta spec (resultado) | O passo manual do Job vira conferência |

## 4. Execução
1. F1 com 1 revisor do banco (opus max). O SQL vai ao agente do Lovable com OK do Davi; depois, puxar a `main` com o `types.ts` novo.
2. C1 e C2 em paralelo (arquivos separados); C3 pela sessão principal.
3. Revisão final: banco, mensageria e telas, em paralelo; corretor e checagem.
4. Suíte 3 vezes e build; commit, push e publicação com ordem do Davi. Depois da 1ª mensagem real, conferir em Jobs que o `nina-mensageria` passou a chamar `public.tocar_despertador()` e que o `worker_visto_em` segue a cada minuto.

## 5. Resultado (03/11/2026)
O envio `nina_despertador` foi **recusado pela ferramenta de migration do Lovable**, antes de rodar qualquer comando: "Agent SQL cannot inspect cron internals or author HTTP cron jobs. Use create_http_schedule, list_http_schedules, update_http_schedule, or delete_http_schedule. SQL-only cron.schedule tasks remain supported." Nada foi aplicado (conferido por SELECT), e o Job `nina-mensageria` do Lovable continua igual. Custo: 3,4 créditos.

O Lovable só aceita agendamento que chama a internet pelo agendador dele. Por isso, o app criar o próprio despertador não passa como está. A fundação (o SQL, a imitação de cron e net e os testes) fica guardada na worktree `/tmp/wt-desp-f1`, sem commit, até o Davi escolher o caminho.

**Remix de teste, no mesmo dia:** a cópia `nina-remix-teste-1` veio sem o agendamento (e sem os dados, o gatilho da 1ª conta e o tempo real). Com a cópia publicada, uma mensagem ao agente do Lovable dela pediu o `create_http_schedule`, junto com o SQL do pós-remix. O worker da cópia passou a rodar a cada minuto. O agendador do Lovable recebe só o caminho da rota: o endereço (`https://project--<id da cópia>.lovable.app`) e a senha ele põe sozinho. O passo manual fica sendo uma frase ao agente da cópia, depois de publicar ("Depois do remix", no CLAUDE.md). O desenho deste arquivo fica de lado.

**Teste do agendamento escrito no código (opção 1; 03/11/2026, OK do Davi, 1,7 crédito):**
- **A ideia:** o nitro, que empacota o servidor, transforma o `scheduledTasks` do `vite.config.ts` num agendamento do próprio Cloudflare (Cron Trigger). A tarefa `src/tarefas/relogio.ts` chama a rota do worker por dentro do servidor (`serverFetch`), com a senha do Job.
- **Build local:**
  - no modo de publicação padrão do Lovable (`LOVABLE_SANDBOX=1`), saíram o agendamento a cada minuto no arquivo do Cloudflare e a parte agendada do servidor, que roda a tarefa;
  - no outro modo da configuração do Lovable (`lovable-fetch-bundle`), não sai nada disso.
- **Na cópia:** o agente apagou o Job `nina-mensageria` (a ferramenta dele não desativa) e criou os dois arquivos, sem mudar mais nada. A cópia foi publicada (deploy 084832ba).
- **Resultado: não rodou.** Sem nenhum job no banco, o `worker_visto_em` ficou parado em 13:30:00 até pelo menos 14:00:58 UTC. A versão nova estava no ar desde no máximo 13:41, além dos 15 min que a Cloudflare dá para um agendamento novo valer.
- **Logs do servidor da cópia** (Cloud → Logs → Server logs, print do Davi):
  - até 10:30:00 (horário de Brasília), um `POST .../api/public/cron/mensageria → 0 (canceled)` por minuto, que é o Job do Lovable desistindo em 5 s, como na prova de 29/10;
  - às 10:31:23, o `GET` da prévia que o agente usou para conferir o build;
  - depois disso, nada: nenhuma linha `[nina:relogio]` e nenhuma execução. A única linha nova, às 14:31:53, é um `GET` da prévia com `__lovable_receipt`, que é o editor abrindo o projeto (`source: "request"`);
  - às 14:36, quatro horas depois, o `worker_visto_em` seguia em 10:30.
- **Conclusão:** o Lovable não roda o agendamento escrito no código. A única coisa que não deu para ver foi o registro de agendamentos do próprio Cloudflare, mas o banco também não recebeu nenhum sinal. A opção 1 está descartada.
- **Onde estão os arquivos:** os dois ficaram só na cópia e na worktree `/tmp/wt-relogio`, sem commit.
