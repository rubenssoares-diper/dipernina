# Lacunas da mensageria: spec e plano (02/11/2026)

Fecha as lacunas achadas no status de 02/11/2026: só o caminho Meta + Anthropic foi provado de verdade; o resto foi testado só com simulação. Decisões, contratos, tarefas e execução. Os fatos do código (com arquivo:linha) estão no scratchpad da sessão 8db5341a, em `lacunas/fatos-*.md`.

## 1. Decisões

**Do Davi** (dois blocos, os dois com "ok" em 02/11):
1. **Áudio sem chave de Escuta.**
   - Com texto junto, a Nina responde o texto.
   - Se a rodada for só áudio, ela pede, em texto, para o lead escrever. Se ele insistir no áudio, a conversa vai para a equipe.
   - Com a Anthropic e sem nenhuma Escuta, o cérebro avisa que a Nina não entende áudio. O cérebro aqui é o cartão da Configuração e a etapa do onboarding.
2. **Bolha da Nina que falha de vez no envio.** A conversa vai para "Precisam de você" com o motivo "Mensagem da Nina não entregue", e a Nina para nela.
3. **Data e horário.** A Nina recebe a data e a hora de São Paulo. Fora do horário, responde normalmente, avisa quando a equipe volta e não promete atendimento humano naquela hora. O horário continua texto livre.
4. **Desconectar.** Desfaz o webhook no provedor quando a API permite, sem desparear o número. Quando não permite, a tela lembra de tirar no painel do provedor.
5. **Zernio.** O "Tentar de novo" passa a reenviar de verdade. O "lido" fica como está.
6. **Teste real.** Começa pelos gateways do primeiro cliente, com número de teste e o roteiro em `docs/roteiro-teste-real.md`.
7. **Contexto fraco.** Um aviso discreto no Contexto e na Saúde, sem bloquear. Conta como fraco o campo vazio ou com menos de 20 letras, sem contar espaços.
8. **Testes SQL no repositório.** Com o PGlite como dependência de desenvolvimento. O "ok" vale como OK para instalar.

**Do Davi, no fechamento** (02/11, "Ok, todas"):

9. **Segundo áudio antes de o pedido sair.** Só conta como insistência o áudio que chega depois de a bolha do pedido sair para o lead (status enviada, entregue ou lida). Antes disso, a Nina fica quieta.
10. **Trocar de WhatsApp.** Com a conexão antiga, faz o mesmo que o Desconectar:
    - na Evolution e na Zernio, tenta desligar o webhook;
    - na Meta e na Z-API, a tela lembra de tirar no painel.
11. **Desconectar com mensagens na fila.** A Nina para em silêncio:
    - as bolhas dela que iam sair viram canceladas;
    - a rodada que estava terminando conclui sem mandar nada, e nada vai para "Precisam de você";
    - as mensagens da equipe que estavam na fila ficam como "não enviada", com o "Tentar de novo".
12. **Contexto fraco.** Em Horário, Preço e Tom de voz, só o campo vazio conta como fraco. Nos outros 5, continua valendo "menos de 20 letras, sem contar espaços".

16. **Trocar de WhatsApp com mensagens na fila** (02/11, "Sim, param"). As mensagens da Nina que estavam na fila da conexão antiga param em silêncio, como no Desconectar. Por coerência, a resposta que a Nina estava terminando no instante da troca também conclui calada.

**Do Davi, para uma rodada própria do Dashboard, depois desta entrega:**

13. "Resolvidas só pela Nina" conta só as conversas em que a Nina respondeu (pede migration).
14. A linha "onboarding" do custo some enquanto for US$ 0,00.
15. A falha resolvida na tentativa seguinte, sem conversa afetada, não aparece em "Problemas".

**Premissas aceitas:**
- Quando a transcrição falha de vez com a chave de Escuta configurada (por exemplo, formato recusado), a Nina age como sem Escuta.
- A mídia da Zernio e da Evolution ganha limite de 25 MB, e o erro definitivo não gasta as 3 tentativas.
- O limite de 2.000 letras vale também para a pergunta das perguntas livres, com no máximo 50 perguntas.
- O Contexto só é gravado pelas funções.
- Chave sem crédito fica como está.
- Migrations só pelo agente do Lovable, com OK por envio.
- Commit e publicação só com ordem do Davi.

**Mudanças de premissa depois da pesquisa (avisadas ao Davi):**
- **Meta: edição e exclusão do lead ficam como estão.**
  - A edição chega como `unsupported` com `unsupported.type = "edit"`, sem o texto novo.
  - Para a exclusão, não há aviso confirmado. Fontes: [referência `unsupported` da Meta](https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/reference/messages/unsupported/) e `docs/pesquisa-gateways-whatsapp.md`, linhas 232 e 239.
- **Z-API: não há API documentada para desligar o webhook.**
  - [A doc](https://developer.z-api.io/webhooks/introduction) só mostra como trocar a URL.
  - Como na Meta, o Desconectar lembra de tirar o webhook no painel.
  - O roteiro do teste real confere se mandar o valor vazio desliga.
- **Evolution: `webhook/set` com `enabled: false`** ([guia de webhooks](https://doc.evolution-api.com/v2/en/configuration/webhooks)).
- **Zernio:** PUT `/webhooks/settings` com `{ webhookId, isActive: false }`, como o código já faz com as sobras.

**Fora deste plano:**
- o "lido" da Zernio;
- a chave sem crédito;
- vídeo e figurinha no envio (decisão da v1);
- horário estruturado;
- o cartão Voz, que vira verdade com a entrega da sessão da voz.

**Coordenação com a sessão da voz** (`local_18f5afbc`): a entrega dela mexe em `responder`, `historico`, `instrucoes`, `acoes.server.ts`, `leitura.ts`, Saúde e `dashboard/dados/montar.ts`. Por isso:
- **Onda A:** só arquivos fora da lista dela.
- **Onda B:** começa depois que a entrega dela estiver na `main`. A sessão da voz avisa o commit. Nessa onda, os arquivos são editados por Edit, nunca copiados de uma worktree.
- **Cuidado no envio:** o `enviarMensagem` (ciclo) e o envio de áudio da Nina não mudam. O áudio sai como nota de voz, sem legenda.

## 2. Contratos

### 2.1 Banco: 3 envios ao agente do Lovable, nesta ordem
**L1 `nina_lacunas_enums`** (aplicado em 02/11, migration `0016`): `alter type public.motivo_humano add value if not exists 'envio_falhou';`

**L2 `nina_lacunas_funcoes`** (aplicado em 02/11, migration `0017`). Recriar sempre com `create or replace` e a mesma assinatura, partindo do texto mais recente de cada função. Antes, ler no banco real `pg_get_function_identity_arguments` e `pg_get_function_result`. Toda função nova leva `revoke execute ... from public, anon, authenticated`.
- **Trava no começo:** sem o valor `envio_falhou` (L1), o envio para com `falta_o_L1_envio_falhou`. Ela só lê o catálogo, por isso passa também com o L1 e o L2 na mesma transação.
- **`mensagens.reenvios`:** coluna `int not null default 0`, com `check (reenvios >= 0)`.
- **`reenviar_mensagem(uuid)`** (texto da 0006): acrescenta `reenvios = reenvios + 1`.
- **`dashboard_periodo`** (texto da 0008): acrescentar `'envio_falhou'` às duas listas de falha, nas linhas 276 e 279.
- **`desistir_midia(p_msg uuid, p_erro text) returns void`** (nova, só `service_role`): faz `midia_status = 'falhou'` quando a mídia ainda não foi copiada, sem gastar tentativas.
- **`contexto_salvar`** (texto da 0009):
  - a pergunta de cada item passa pelo mesmo `c_limite` (erro `limite_tamanho`);
  - mais de 50 itens dá `raise exception 'limite_itens'`.
- **Fechar o insert direto:** `drop policy contexto_versoes_admin_insere on public.contexto_versoes; revoke insert on public.contexto_versoes from authenticated;`. O `contexto_salvar` e o `contexto_restaurar` são `security definer` e continuam gravando.

**L3 `nina_lacunas_gatilho`** (o gatilho, separado do L2). Vai **depois de publicar** as telas que conhecem o motivo `envio_falhou`: sem elas, a tela publicada mostraria um motivo sem texto. Começa com a mesma trava do L2.
- **Gatilho `mensagens_envio_falhou`:**
  - roda `after update of status on public.mensagens for each row`, com `when (new.status = 'falhou' and old.status is distinct from 'falhou' and new.direcao = 'saida' and new.origem = 'nina')`, e chama `public.tg_mensagens_envio_falhou()`, que é `security definer` com `search_path ''`;
  - com a conversa em modo `nina` (`for update`), ele grava `modo = 'humano'`, `aguardando_humano_desde = now()`, `motivo_humano = 'envio_falhou'` e `responder_apos = null`, marca `rodadas.foi_para_equipe` e insere o evento `('passou', 'envio_falhou')`, como no ramo da equipe do `falhar_rodada` (0006:552-562);
  - a Nina para nela: as outras bolhas dela ainda `na_fila` nessa conversa viram `cancelada` (pulando a que outra transação travou);
  - com a conversa fora de `nina`, não faz nada;
  - cobre os 4 caminhos que deixam a bolha em `falhou`: `falhar_envio`, as duas saídas de `pegar_envios` e `atualizar_status`.

### 2.2 Mensageria
- **Chave da Zernio** (`ciclo.server.ts:580`): `chave: m.reenvios > 0 ? \`${m.id}:r${m.reenvios}\` : m.id`.
  - As tentativas automáticas continuam com a mesma chave.
  - O 422 de "envio incerto" continua igual.
- **`copiarMidia` (ciclo):**
  - antes de baixar, se `m.midia_tamanho` passar de 25 MB, chama `desistirMidia(m.id, "midia_grande_demais")`, sem baixar;
  - no `catch`, um `ErroGateway` com `definitivo` chama `desistirMidia(m.id, codigo)`;
  - o resto continua como hoje (`concluirMidia(..., false)`).
- **`baixarMidia` da Zernio e da Evolution:** `MAX_BYTES_MIDIA = 25 * 1024 * 1024`, com o erro `ErroGateway("midia_grande_demais", true)`.
  - Na Zernio, confere o `content-length` e o tamanho real.
  - Na Evolution, confere o tamanho dos bytes decodificados.
- **Adaptador:** ganha o opcional `desligarWebhook?(c: ConexaoServidor): Promise<void>` (`nucleo/tipos.ts`).
  - Evolution: `postar(s, "webhook/set", { webhook: { enabled: false, url, byEvents: false, base64: false, events } })`, com a URL atual.
  - Zernio: `isActive: false` em cada webhook "nosso", pela mesma regra de reconhecimento do `configurarWebhook`.
  - Meta e Z-API não têm.
- **Onda B, `desconectarConexaoLogica`:**
  - chama `desligarWebhook` antes do `desativarConexao`, porque o gatilho da 0000 apaga os segredos quando a conexão é desativada;
  - é melhor esforço: a falha não impede desconectar;
  - o retorno ganha `aviso?: "webhook_no_painel" | "webhook_nao_desligado"`. O primeiro vale para Meta e Z-API, o segundo para quando o desligar falhou.
- **Onda B, `responderRodada`:**
  - `carregarDados` passa a ler o `texto` das entradas;
  - se houver entrada de texto com conteúdo, a rodada segue normal, e o histórico já marca `[áudio sem transcrição]`;
  - se a rodada for só áudio sem transcrição e a última rodada concluída da Nina na conversa tiver `{ ferramenta: "pedir_texto" }`, sem texto do lead depois, chama `falhar(rodada.id, "audio_sem_transcricao", false)`;
  - senão, faz `concluir` com uma bolha fixa `{ texto: TEXTO_PEDIR_ESCRITA }`, sempre em texto, fora do modo fala, e grava `ferramentas = [{ passo: 0, ferramenta: "pedir_texto", entrada: { motivo: "audio_sem_transcricao" }, resultado: null }]`;
  - `TEXTO_PEDIR_ESCRITA` = "Não consigo ouvir áudio por aqui. Pode me escrever a sua mensagem?".
- **Onda B, data e hora:**
  - a primeira linha do bloco do fim (o mesmo do `<dados_do_contato>`) passa a ser `Agora: <dia da semana>, <dd/mm/aaaa>, <HH:mm> (horário de Brasília)`. Ela vem de `Intl` com `America/Sao_Paulo` e fica fora das instruções por causa do cache;
  - `REGRAS` ganha duas regras:
    - `[áudio sem transcrição]` quer dizer que a Nina não ouviu: ela responde ao texto e pede para escrever, se o áudio parecer importante;
    - fora do horário do Contexto, ela responde, diz quando a equipe volta e não promete pessoa agora.

### 2.3 Telas
- **Motivo `envio_falhou`:**
  - `MOTIVO_LONGO`: "Mensagem da Nina não entregue". `MOTIVO_CURTO`: "Mensagem não entregue". Os dois ficam em `comum/LinhaConversa.tsx`, e o `Record` completo obriga a preencher;
  - entra no `MOTIVOS_FALHA` de `comum/LinhaConversa.tsx` e de `exemplo/regras.ts`;
  - o `AVISO_FALHA` muda em `chat/Conversa.tsx` e em `kanban/GavetaLead.tsx`;
  - Onda B: `dashboard/dados/montar.ts` e `versoes/final/Cartoes.tsx`.
- **Contexto:**
  - o campo da pergunta (`Editor.tsx:578-586`) ganha `maxLength` de 2.000 e o `Contador`;
  - `passaDoLimite` (`regras.ts:446`) passa a conferir a pergunta;
  - teto de 50 perguntas: o card "Novo item livre" (`Mapa.tsx:645`) fica desligado, com o motivo, e o Ensinar não cria a 51ª;
  - `textoDoErro` ganha `limite_itens` ("O Contexto já tem 50 perguntas livres. Apague uma para criar outra."), e `dados/erros.ts` ganha o código `limite_itens`;
  - nova regra `camposFracos(versao): CampoTexto[]` em `contexto/regras.ts`;
  - o cabeçalho da `TelaContexto.tsx` (604-611) mostra o aviso "A Nina sabe pouco sobre: Preço, Diferenciais" quando houver campo fraco.
- **Onda B:**
  - **Saúde:** mostra o mesmo aviso de Contexto fraco e passa a ler `useContextoAtual`.
  - **`CartaoCerebro` e `EtapaCerebro`:** com o provedor `anthropic` e `!esc.chave && !esc.viaCerebro && !esc.viaVoz`, mostram o aviso "Com a Anthropic, a Nina não entende áudio. Adicione uma chave de Escuta (OpenAI ou Groq) ou a da voz (ElevenLabs)."
  - **Diálogo do Desconectar:** ganha o lembrete por provedor, "Tire também o webhook no painel da Meta/Z-API.", e o aviso `webhook_nao_desligado` vira texto.

### 2.4 Testes do banco no repositório
- **Dependência:** `@electric-sql/pglite@0.5.10` em `devDependencies` (`bun add -d`, pela sessão principal).
- **`src/test/banco/`:**
  - `montar.ts`: a imitação como superusuário, depois `drizzle/migrations/*.sql` em ordem como `dono_app`. Faz `dumpDataDir` uma vez e `loadDataDir` por teste;
  - `supabase-imitacao.sql`;
  - os testes do banco2 portados para o vitest, com `// @vitest-environment node`, os helpers `sql`, `como`, `criarUsuario`, `erro` e `igual`, sem os 2 testes de transição de base e sem os `t.aplicar` do `banco2/sql`, e com caminhos relativos ao repositório.
- **`src/test/setup.ts`:** só mexe em `window` quando ela existe.
- **Testes novos:**
  - o gatilho do envio que falha: bolha da Nina, bolha da equipe e conversa fora de `nina`, pelos 4 caminhos;
  - `reenvios`;
  - `desistir_midia`;
  - `contexto_salvar`: a pergunta longa e o item 51;
  - o insert direto recusado para `authenticated`;
  - o `dashboard_periodo` contando `envio_falhou` como falha.

### 2.5 Roteiro do teste real
`docs/roteiro-teste-real.md` traz, por gateway (Meta, Z-API, Evolution e Zernio) e por provedor (resposta Anthropic e OpenAI; Escuta OpenAI e Groq; voz):
- os passos;
- o que ver na tela;
- os SELECT que a sessão principal roda para conferir;
- os pontos "a confirmar": Z-API com valor vazio, citação na Evolution, campo da citação na Zernio e QR da Z-API.

### 2.6 Respostas do fechamento (decisões 9 a 12)
- **9:**
  - o `depoisDoPedido` (`ia/responder.server.ts`) compara o áudio com o `momento` da bolha do pedido, só quando ela já saiu (status enviada, entregue ou lida). O `concluir_envio` grava `momento = now()` na saída;
  - com a bolha ainda `na_fila` ou `enviando`, vale `antes_do_pedido`;
  - com a bolha `falhou` ou `cancelada`, a Nina pede de novo, como já é hoje.
- **10:**
  - o `gravarConexao` (`nucleo/conexoes.server.ts`) chama o mesmo desligar do Desconectar com a conexão anterior, antes de desativá-la, porque o gatilho apaga os segredos. É melhor esforço, com o teto de 8 s;
  - para isso, o desligar sai do `configuracao/acoes.server.ts` para um módulo do `nucleo/`;
  - o retorno do salvar ganha o mesmo `aviso` do Desconectar, sobre a conexão antiga, e a tela do Trocar mostra o lembrete;
  - pela decisão 16, o Trocar também para a fila da conexão antiga (`pararFilaDaConexao`, a mesma do Desconectar), entre desativar a anterior e ativar a nova.
- **11:**
  - no `desconectarConexaoLogica`, depois do `desativarConexao`, as bolhas da Nina `na_fila` daquela conexão viram `cancelada`, o que não dispara o L3;
  - as mensagens da equipe `na_fila` daquela conexão viram `falhou`, com o erro `conexao_inativa`;
  - é melhor esforço: a falha fica na auditoria e não desfaz o Desconectar;
  - no `responder`, o `concluir` que dá `sem_conexao_ativa` tenta de novo com a lista de respostas vazia: a rodada conclui sem mandar nada. Se isso falhar, vale o caminho de hoje. O `janela_fechada` continua indo para a equipe.
- **12:** o `camposFracos` (`contexto/regras.ts`) só marca Horário, Preço e Tom de voz quando estão vazios.

## 3. Tarefas
| Id | Onda | Etapa | Arquivos | Aceite (o agente roda sozinho) |
|---|---|---|---|---|
| F1 | A | Fundação | `scratchpad/lacunas/sql/{L1,L2}.sql`, `src/test/banco/**`, `src/test/setup.ts` | Os testes do banco passam no PGlite com 0000-0015 + L1 + L2, inclusive os novos da 2.4. O `bun run test` inteiro passa |
| F2 | A | Fundação | `nucleo/tipos.ts` (`desligarWebhook?`), `dados/erros.ts` (`limite_itens`), `comum/LinhaConversa.tsx` e `exemplo/regras.ts` (motivo), `contexto/regras.ts` (`camposFracos`) | tsc 0 e testes de unidade novos. O tipo `envio_falhou` vem do `types.ts` depois de L1 |
| C1 | A | Construção | `nucleo/ciclo.server.ts`, `nucleo/banco.server.ts` (`desistirMidia`), `gateways/zernio/index.ts`, `gateways/evolution/index.ts` | Testes: chave com `:rN`, mídia grande sem baixar e sem 3 tentativas, definitivo desiste, regressão do áudio da Nina sem legenda |
| C2 | A | Construção | `gateways/evolution/index.ts`, `gateways/zernio/index.ts` (`desligarWebhook`) | Testes: corpo e endpoint de cada um, e falha propagada |
| C3 | A | Construção | `chat/Conversa.tsx`, `kanban/GavetaLead.tsx`, `contexto/{Editor,Mapa,TelaContexto,Ensinar,loja,regras}` | Testes de tela: motivo novo, contador da pergunta, teto de 50, aviso de campo fraco |
| C4 | A | Construção | `src/test/banco/*.test.ts` (o porte dos cerca de 145 testes) | `bun run test` passa, e o tempo do banco fica medido |
| C5 | A | Construção | `docs/roteiro-teste-real.md` | Cobre os 4 gateways, os provedores e os pontos a confirmar |
| B1 | B | Construção | `ia/responder.server.ts`, `ia/historico.server.ts`, `ia/instrucoes.ts` | Testes: texto + áudio responde, só áudio pede em texto, de novo vai para a equipe, linha "Agora:", regras novas |
| B2 | B | Construção | `configuracao/acoes.server.ts`, `configuracao.functions.ts`, `TelaConfiguracao.tsx` (diálogo) | Testes: chama antes de desativar, o aviso de cada provedor, falha não impede |
| B3 | B | Construção | `configuracao/{Saude,CartaoCerebro}.tsx`, `onboarding/cerebro/EtapaCerebro.tsx` | Testes dos avisos de Contexto fraco e do áudio sem Escuta |
| B4 | B | Construção | `dashboard/dados/montar.ts`, `versoes/final/Cartoes.tsx` | Testes: `envio_falhou` nos problemas e nos motivos |

## 4. Execução
**Onda A**
1. F1 e F2 rodam em paralelo, porque não têm arquivo em comum.
2. 1 revisor por tarefa: banco com opus max, e o resto com opus xhigh.
3. Os envios L1 e L2 vão ao agente do Lovable pela sessão principal, com OK do Davi em cada um. Depois, puxar a `main` com o `types.ts`. Feito em 02/11 (`0016` e `0017`).
4. C1 a C5 rodam em paralelo. C1 e C2 mexem nos mesmos 2 gateways, então C2 vai depois de C1.
5. Revisão final: banco (opus max), mensageria e telas (opus xhigh). Depois o corretor (high) e a checagem (medium).
6. Rodar tsc, testes e build.
7. Commit e push com ordem do Davi, avisando antes a sessão das telas.
8. Publicar com OK do Davi. Depois, o envio L3 (o gatilho), também com OK.

**Onda B**, depois do commit da voz:
1. B1 a B4: B1 sozinho, B2 a B4 em paralelo.
2. A mesma revisão da onda A.
3. Commit, push e publicação com OK do Davi.
4. O teste real segue o roteiro, com números de teste.

**Sempre:**
- A sessão principal faz o que tem efeito fora do PC: envio ao Lovable, consultas e publicação.
- Os agentes não usam MCP nem rodam ssh, docker ou git que grava, e fecham o relatório com `acoes_com_efeito`.

## 5. Resultado (02/11/2026)

**Banco:**
- O L1 (`0016`) e o L2 (`0017`) foram aplicados e conferidos por SELECT.
- O L3 foi aplicado em 02/11, depois da publicação, como a migration `0018_nina_lacunas_gatilho` (commit c77f5cd do agente do Lovable). O texto é igual ao enviado, e o gatilho e as permissões foram conferidos por SELECT. Os testes do gatilho agora rodam no `bun run test` normal.
- Além do contrato, o L3 cancela a rodada da Nina que ainda está rodando na conversa e solta as entradas dela, como o `assumir_conversa`. Sem isso, a despedida de um `passar_para_humano` dela entraria na fila.
- Nenhuma versão do Contexto passa dos limites novos (2 versões, no máximo 1 pergunta livre), então o `contexto_restaurar` sem as conferências não trava o Salvar.

**Código:** fundação, ondas A e B (workflows `wf_e23f92ae-c1d` e `wf_bbf8fa1d-acc`), revisão do conjunto e correções (`wf_95cafd37-a64`). Sobre a `main` 7c477f7, a suíte inteira com o L3 passou 3 vezes seguidas (3.593 testes, sem erro solto). Por cima da 371f53a (o número do WhatsApp da sessão do QR), o tsc deu 0, a suíte passou 2 vezes seguidas (139 arquivos, 3.711 testes, sem erro solto) e o build passou.

**Diferenças do contrato:**
- **Desligar o webhook da Zernio:** só os webhooks desta conexão (a URL com o id dela, ou o nome exato `Nina <8 letras do id>`, mais o `accountIds`). A regra é mais estrita que a do `configurarWebhook`, para não desligar outra cópia da Nina.
- **Desligar o webhook da Evolution:** faz antes um GET `webhook/find`, porque o `webhook/set` exige a URL, e só desliga se a URL for desta conexão. O formato da resposta do `webhook/find` fica para o teste real.
- **Download de mídia da Evolution:** o 4xx genérico do `getBase64FromMediaMessage` é tratado como passageiro, salvo 401 e 403.
- **Áudio ainda pendente** (a cópia ou a transcrição vai ser tentada de novo): a rodada falha como passageira com `audio_sem_transcricao`. Na 3ª tentativa, vai para a equipe.
- **Pedido de escrever:**
  - vale também quando a transcrição falha de vez com a chave de Escuta configurada;
  - o pedido anterior só conta depois da última devolução para a Nina, e só se a bolha dele não foi cancelada nem falhou;
  - o áudio que chegou antes da bolha do pedido não conta como insistência, e a Nina fica quieta.
- **Zernio:** o áudio sai sem legenda (`message` só fora do áudio), como nos outros 3 gateways.
- **Texto do lead:** "Agora:" no começo de linha é neutralizado.
- **Desconectar:**
  - mostra "Desconectando…";
  - o lembrete do webhook fica no cartão desconectado;
  - a auditoria grava a causa (`webhook_causa`).
- **Textos da Configuração e do Dashboard:** "a Nina pede texto" no lugar de "os áudios vão para a equipe".
- **Testes:** a preparação limpa no fim de cada arquivo os temporizadores que ele deixou (`src/test/temporizadores.ts`). Era o que fazia a suíte terminar com "document is not defined".

**Não testado:**
- o caminho real (os 4 gateways, os provedores e o desligar do webhook);
- prints em 2 larguras (sem servidor nesta VM);
- o gatilho do L3 com mensagens reais (ele está no banco desde 02/11, mas nenhuma bolha da Nina falhou ainda).

**Decisões do Davi:** respondidas em 02/11 (9 a 15, na seção 1). As de 9 a 12 entram nesta entrega (contrato 2.6, workflow `wf_079cec9f-566`). As de 13 a 15 vão para uma rodada própria do Dashboard.

**Respostas 9 a 12, além do contrato:**
- O pedido de escrever que conclui calado (`antes_do_pedido`) grava `entrada.pedido_rodada`: é a rodada que tem a bolha do pedido, e o áudio seguinte compara com ela.
- No `sem_conexao_ativa`, o `responder` conclui calado: no Desconectar e, pela decisão 16, também no meio do Trocar. Se a 2ª chamada falhar, a rodada vai para a equipe, como antes.
- O desligar do webhook mora em `nucleo/desligar-webhook.server.ts`, e a fila parada (`pararFilaDaConexao`) em `nucleo/parar-fila.server.ts`. O Trocar para a fila da anterior entre o passo 2 (desativar) e o 3 (ativar a nova), quando não há conexão ativa. A falha vai para a auditoria (`fila_causa`) e não impede a troca.
- **No Trocar:**
  - se o webhook da anterior foi desligado e a desativação dela falha, o salvar devolve `troca_sem_desativar`. A anterior continua ativa, e salvar de novo termina a troca;
  - o `configurarWebhook` da Zernio não reaproveita a entrada de outra conexão.

**Limites conhecidos:**
- No onboarding refeito com uma conexão ativa, a troca desliga o webhook antigo, mas a etapa de conexão não mostra o lembrete do painel.
- No Trocar, uma bolha da Nina gravada por uma rodada que termina no exato instante da parada ainda pode escapar. Depois de ativar a nova, ela falha e, com o L3, leva a conversa para a equipe. É raro.
- Uma bolha da Nina que estava saindo (`enviando`) na hora do Desconectar ou do Trocar ainda pode falhar e, com o L3, levar a conversa para a equipe.
- Se o passo 3 do Trocar (ativar a nova) falhar duas vezes, fica sem conexão ativa até salvar de novo, e as rodadas concluem caladas como no Desconectar.
