# Spec: mensageria da Nina

Perguntas fechadas com o Davi em 29/10/2026 (2 blocos). Base: o banco já aplicado (`docs/spec-banco-nina.md`, migrations 0000 a 0003) e as pesquisas em `docs/pesquisa-gateways-whatsapp.md` e `docs/pesquisa-motores-ia.md`. Construída em 29/10/2026: núcleo, IA e os 4 gateways, com 395 testes. O teste ponta a ponta com número real ainda não foi feito.

## Decisões

**Do Davi**
1. Tudo roda dentro do Lovable Cloud, sem worker nem servidor externo, porque o projeto vai ser remixado.
2. Os 4 gateways entram juntos: Meta direta, Zernio, Z-API e Evolution (só no modo QR code). Cada um é construído num workflow independente. O conector do Lovable fica fora.
3. A Nina responde em até cerca de 20 s depois que o lead para de digitar: 8 s de espera mais o tempo da IA. O Job do Lovable é de 1 min, e o worker roda ~45 s de cada minuto. Uma conversa que fica pronta nos ~15 s em que ele está parado espera a chamada seguinte, e nesse caso a resposta pode passar dos 20 s.
4. Mídia: texto, áudio (transcrito) e imagem (a Nina vê). Documento e vídeo são guardados, e a Nina vê só `[documento: <nome>]` ou `[vídeo]`.
5. A chave mestra da cifra é **derivada da `SUPABASE_SERVICE_ROLE_KEY`**, sem Secret manual (muda a decisão 9 da spec do banco).
6. Até 3 bolhas curtas por resposta.
7. Ao passar para humano, a Nina se despede do lead no tom do Contexto.
8. Quando a Nina pega a conversa, marca as mensagens do lead como lidas e mostra "digitando…" nos gateways que permitem.
9. Lead em Ganho ou Perdido que escreve é respondido normalmente. A Nina só pode mover o card para as etapas marcadas "a Nina pode mover".

**Premissas (técnicas)**
- **Webhook** = rota do app `POST /api/public/whatsapp/$gateway/$conexao` (e `GET` para o desafio da Meta). Ela valida, grava o bruto em `eventos_webhook`, traduz e chama `registrar_entrada`, `registrar_saida_celular` ou `atualizar_status`, e responde na hora. Assinatura inválida → 401. Erro do banco → 500, para o gateway reenviar.
- **Worker** = rota do app `POST /api/public/cron/mensageria`, protegida por `authenticateCronRequest` (`cron-auth.ts`), chamada por um **Job gerenciado do Lovable a cada 1 min**. Conferido em 29/10/2026: o agendador do Lovable só aceita intervalo de minuto (sintaxe cron), não deixa configurar o tempo limite e só chama rotas em `/api/public/...`. Cada chamada roda `rodarLaco` (o limite vem da prova, mais abaixo):
  - orçamento de 45 s, contado do início do pedido;
  - repete a passada (`rodarCiclo`) enquanto sobrarem 5 s ou mais;
  - espera 2 s quando a passada não acha trabalho.

  Cada passada:
  - limpeza de `eventos_webhook` com mais de 30 dias (500) e eventos pendentes (20), só na 1ª passada da chamada;
  - mídias: 5, uma por vez, só com 15 s ou mais até o fim. O download vai até o fim menos 6 s. Áudio com menos de 5 s até o fim não chama a transcrição, salvo na 3ª tentativa. Mídia que falha ou é devolvida não volta na mesma chamada;
  - rodadas da Nina: 3, só com 20 s ou mais até o fim;
  - envios: até 20, um por vez.

  O corte do Lovable não pode cair entre o gateway aceitar o envio e o `concluir_envio` gravar, senão a mensagem sai 2 vezes. Por isso:
  - o pedido ao gateway tem teto de 10 s (texto) ou 20 s (mídia);
  - um envio só começa se o teto dele, mais 2 s, cabe até o fim mais 5 s (50 s do início);
  - depois que uma mídia é devolvida por falta de tempo, o resto da chamada só pega envio quando cabe uma mídia inteira (`envioComTetoDeMidia`);
  - na 3ª tentativa, o envio sai mesmo com pouco tempo. Se der tempo esgotado, a mensagem fica `enviando` (conta em `envios.incertos`). Em 2 min, o `pegar_envios` decide pelo eco do gateway entre `enviada` e `falhou`, sem reenviar.

  Duas chamadas ao mesmo tempo são seguras, graças ao SKIP LOCKED das funções do banco.
- **Prova** (feita e removida em 29/10/2026): uma rota temporária, chamada por um Job de 1 min, gravou o progresso a cada 10 s, e o resultado foi lido por SELECT. Está na seção "Resultado da prova".
- O webhook e o Job só funcionam no **app publicado**. O teste de ponta a ponta exige publicar, com o OK do Davi.
- O Job é criado pelo agente do Lovable, com OK. Ele não vai no remix: está em "Depois do remix", no `CLAUDE.md`.
- Credenciais de cada conexão ficam em `conexoes.segredos`, cifradas. Os nomes dos segredos são fixos por gateway:
  - Meta: `token`, `appSecret`, `verifyToken`;
  - Zernio: `apiKey`, `webhookSecret`;
  - Z-API: `instanceToken`, `clientToken`, `tokenUrl`;
  - Evolution: `apiKey`, `tokenUrl`.

  Os valores que nós geramos (`verifyToken`, `webhookSecret`, `tokenUrl`) usam 32 bytes aleatórios. O que não é segredo vai em `parametros`.
- Configurar o webhook no gateway: Z-API, Evolution e Zernio, pela API deles, ao salvar a conexão. Na Meta, a tela mostra a URL e o `verifyToken` para colar no painel da Meta. A URL usa a origem de onde o admin salvou; se for a prévia, a resposta leva um aviso.
- **IA:** AI SDK v7 (`ai`, `@ai-sdk/anthropic`, `@ai-sdk/openai`, `@openrouter/ai-sdk-provider`).
  - Instruções da SDR no código, mais o Contexto (versão da rodada), o contato e as últimas 30 mensagens.
  - No máximo 6 passos e `toolCallConcurrency: 1`.
  - Tempo: 40 s por passo. O total é o menor entre 90 s e o fim do worker menos 3 s, aplicado por `abortSignal`. Com menos de 10 s, a rodada nem começa: falha como passageira antes de marcar lida e "digitando".
  - Prazo esgotado no meio: grava o custo dos passos que terminaram e chama `falhar_rodada(..., 'erro_provedor', true)`; a conversa volta na chamada seguinte. Se `passar_para_humano` já rodou, a rodada é concluída sem bolhas e com a auditoria.
  - Lida e "digitando" rodam junto com a IA, com teto de 3 s, e não atrasam a resposta.
  - OpenAI com `store: false`; Anthropic com o `workspace_id`, se houver.
  - Raciocínio das rodadas antigas não volta. Imagem vai como parte `file`, baixada do bucket pelo servidor.
- **Transcrição:** chave de transcrição, se houver. Senão, a mesma chave da resposta (OpenAI `gpt-transcribe`; OpenRouter `openai/whisper-1`). Anthropic sem chave de transcrição → `falhar_rodada(..., 'audio_sem_transcricao', false)`. OGG não aceito → mesmo motivo.
- **Custo:** uma linha em `ia_chamadas` por passo e por transcrição.
  - OpenRouter: `custo_origem = provedor`.
  - Anthropic e OpenAI: pela linha de `ia_precos` vigente, na faixa do tamanho do prompt.
  - Componente usado sem preço → `sem_preco`.
- **Erros da IA:**
  - 401/403 → `chave_invalida` (e `ia_chaves.status = invalida`);
  - 402 ou crédito esgotado → `sem_credito`;
  - 429/5xx/tempo esgotado → passageiro;
  - limite de passos → `limite_passos`.
- **Bucket `midias`:** o servidor cria na primeira mídia com `createBucket('midias', { public: false })`. "Já existe" conta como sucesso, e depois `getBucket` confere que é privado (se for público, para com erro). Caminho `{conversa_id}/{mensagem_id}`, sem extensão, com `contentType`.
- O código fica em pastas novas: `src/features/mensageria/` e `src/routes/api/`. Nada em `src/features/onboarding/` nem em `src/features/servidor/`, que são da outra sessão. A lógica de validação de conexão e de chave já existente é importada de lá, sem alteração.
- Fora desta entrega: templates, follow-up, a tela de Chat (que vai usar as funções de membro), avisos à equipe fora da tela, a ponte oficial da Evolution e o conector do Lovable.

## Resultado da prova (29/10/2026, só SELECT)

- O Job gerenciado (`nina-prova-cron-temporaria`, id 1) roda a cada minuto pelo `pg_net`. A chamada HTTP desiste em **5 s** (`Timeout of 5000 ms reached`, fixo, não configurável). O Job aparece como `succeeded` em `cron.job_run_details`, porque só põe o pedido na fila.
- A rota **continua rodando depois que o Job desiste**. As 3 execuções completas gravaram progresso até **~50 s** (50,3 / 50,7 / 50,9 s), com os 3 `fetch` em 200. Nenhuma chegou a 60 s: o Lovable corta a rota entre 50 e 60 s. As chamadas de minutos seguidos praticamente não se sobrepõem.
- O Job não gera migration e não vai no remix: entra em "Depois do remix", pedido ao agente do Lovable da cópia.
- Consequência para o worker: orçamento de **45 s** por chamada, em laço que repete a passada a cada poucos segundos. Cada rodada da IA recebe um prazo absoluto (abortSignal) e, se não couber, falha como passageira e volta no minuto seguinte, em vez de ficar presa em `rodando` até expirar. Implementado assim (premissa "Worker").

**Limites conhecidos** (revisão de 29/10/2026):
- **Mídia devolvida em 2 chamadas seguidas.** Se uma mídia for devolvida por falta de tempo em 2 chamadas seguidas, ela gasta 2 tentativas. A solução completa muda o banco: `pegar_envios` com filtro de tipo, ou `falhar_envio` sem contar a tentativa quando o motivo for `sem_tempo`.
- **Fila presa até 2 min.** A 3ª tentativa com tempo esgotado segura a fila daquela conversa por até 2 min.
- **Despedida perdida.** Se o prazo cortar a IA depois que `passar_para_humano` rodou (ou enquanto ele roda), a passagem e a auditoria ficam gravadas, mas a despedida não sai.
- **Custo perdido.** O custo do passo cortado pelo prazo não é gravado: o provedor pode cobrar sem aparecer em `ia_chamadas`.
- **Não testado:** se o AI SDK corta de fato uma chamada HTTP real pelo `abortSignal` (só foi testado com o modelo falso) e o corte real do Lovable sobre o laço.

## Contratos (TypeScript; o corpo é escrito na execução)

`src/features/mensageria/nucleo/tipos.ts`:
- `type GatewayId = 'meta' | 'zernio' | 'zapi' | 'evolution'`
- `type Identificador = { tipo: 'telefone' | 'bsuid' | 'lid' | 'zernio_conversa'; valor: string }`
- `type MensagemNormalizada = { id_externo: string; id_gateway?: string; tipo: 'texto'|'imagem'|'audio'|'video'|'documento'|'figurinha'|'outro'; texto?: string; momento: string; midia_ref_externa?: string; midia_mime?: string; midia_nome?: string; midia_tamanho?: number; editada?: boolean; apagada?: boolean }`. Mesmos campos do `p_msg` do banco.
- `type Evento =`
  - `{ tipo: 'entrada'; ids: Identificador[]; nome_whatsapp?: string; msg: MensagemNormalizada }`
  - `| { tipo: 'saida_celular'; ids: Identificador[]; msg: MensagemNormalizada }`
  - `| { tipo: 'status'; id: string; status: 'enviada'|'entregue'|'lida'|'falhou'; momento: string }`
  - `| { tipo: 'conexao'; status: 'conectada'|'desconectada'|'erro'; detalhe?: string }`
  - `| { tipo: 'ignorar'; motivo: string }` (grupo, broadcast, status do WhatsApp, reação)
- `type ConexaoServidor = { id: string; gateway: GatewayId; id_externo: string; parametros: Record<string, unknown>; segredos: Record<string, string>; oficial: boolean }`. Os segredos já vêm decifrados e só existem no servidor.
- `class ErroGateway extends Error { codigo: string; definitivo: boolean }`

`src/features/mensageria/gateways/<gateway>/index.ts` exporta um `AdaptadorGateway`:
- `validarWebhook(req: Request, corpoCru: string, c: ConexaoServidor): Promise<boolean>`
- `responderVerificacao?(url: URL, c: ConexaoServidor): Response | null` (só a Meta)
- `idEvento?(req: Request, corpo: unknown): string | null` (Zernio)
- `traduzir(corpo: unknown, c: ConexaoServidor): Evento[]` (nunca lança erro; o que não entende vira `ignorar`)
- `baixarMidia(ref: string, c: ConexaoServidor, opcoes?: { fimEm?: number }): Promise<{ bytes: Uint8Array; mime: string; nome?: string }>`
- `enviar(p: { destino: Identificador[]; tipo: 'texto'|'imagem'|'audio'|'documento'; texto?: string; midia?: { url: string; mime: string; nome?: string } }, c: ConexaoServidor, opcoes?: { fimEm?: number }): Promise<{ id_externo?: string; id_gateway?: string }>` (falha = `ErroGateway`; o tempo do pedido sai de `tempoEnvio`)
- `marcarLidaEDigitando(p: { destino: Identificador[]; ids_externos: string[] }, c: ConexaoServidor): Promise<void>` (nunca lança erro)
- `configurarWebhook?(c: ConexaoServidor, url: string): Promise<void>`
- `montarConexao(campos: Record<string, string>): { id_externo: string; parametros: Record<string, unknown>; segredos: Record<string, string> }`

O registro `src/features/mensageria/gateways/index.ts` mapeia `GatewayId → AdaptadorGateway`. Ele é criado na fundação, já com as 4 entradas; cada workflow de gateway só preenche a própria pasta.

Núcleo:
- `nucleo/cifra.ts`:
  - `cifrar(texto, aad): Promise<string>` e `decifrar(cifrado, aad): Promise<string>`;
  - a chave sai por HKDF-SHA256 com ikm `SUPABASE_SERVICE_ROLE_KEY`, salt `nina-segredos` e info `v1`;
  - erro `cifra_indisponivel` sem a variável e `cifra_invalida` se a decifragem falhar.
- `nucleo/conexoes.ts`: `carregarConexao(id)`, `conexaoAtiva()`, `gravarConexao(...)`.
- `nucleo/prazo.ts`: `fimEm` é sempre um prazo absoluto (`Date.now()`) da chamada do worker.
  - `tempoAte(tetoMs, fimEm?, folgaMs = 1 s)`;
  - `cabeEnvio(tetoMs, fimEm)` e `tempoEnvio(tipo, fimEm?)`;
  - `FOLGA_CORTE_MS` (5 s), `TETO_ENVIO_TEXTO_MS` (10 s), `TETO_ENVIO_MIDIA_MS` (20 s), `RESERVA_CONCLUIR_ENVIO_MS` (2 s).
- `nucleo/ciclo.server.ts`:
  - `rodarLaco({ orcamentoMs?, inicioEm? }): Promise<ResumoCiclo & { passadas }>`;
  - `rodarCiclo({ fimEm?, orcamentoMs?, eventos?, midias?, limpeza?, envioComTetoDeMidia? }): Promise<ResumoCiclo>`, com `envios: { enviados, falhas, devolvidos, incertos }`.
- `ia/responder.server.ts`: `responderRodada(rodada: Rodada, opcoes?: { fimEm? }): Promise<void>`. Chama `concluir_rodada` ou `falhar_rodada` e grava `ia_chamadas`.
- `ia/transcrever.server.ts`: `transcrever(bytes, mime, opcoes?: { rodadaId?, fimEm? }): Promise<{ texto: string } | { erro: 'audio_sem_transcricao' | 'passageiro' }>` (60 s, cortados pelo prazo).
- **Funções de servidor** (`createServerFn` + `requireSupabaseAuth`; admin conferido por `eh_admin()` com o cliente do usuário; erro `sem_acesso`):
  - `salvarConexao({ gateway, campos }) → { conexao_id, url_webhook, verifyToken?, avisos: string[] }`: valida com a lógica do onboarding, desativa a ativa anterior e grava auditoria;
  - `salvarChaveIA({ finalidade, provedor, modelo, chave, workspace_id? }) → { ultimos4, status }`;
  - `verSegredoGerado({ conexao_id, nome: 'verifyToken'|'webhookSecret'|'tokenUrl' }) → { valor }`.

  Nenhuma devolve chave colada.

## Tasks

| # | Tipo | O quê | Arquivos | Aceite |
|---|---|---|---|---|
| P0 | sessão principal (feita em 29/10/2026) | Instalar os 4 pacotes de IA (OK do Davi); rota de prova; commit e push, publicar e pedir o Job (cada um com OK); ler o resultado por SELECT; decidir rota ou edge | `package.json`, `src/routes/api/public/cron/prova.ts` (removida depois) | Job roda a cada 1 min, a rota responde em ~45 s sem ser cortada, `net._http_response` com 200 |
| F1 | fundação | Núcleo: tipos, registro dos 4 gateways (vazios), cifra, conexões, rota de webhook, rota do worker e ciclo, bucket, funções de servidor | `src/features/mensageria/nucleo/`, `gateways/index.ts`, `src/routes/api/public/whatsapp/`, `src/routes/api/public/cron/mensageria.ts` | `npm test` e `npm run build` passam; testes com supabase e fetch falsos cobrem: assinatura inválida → 401, reenvio do mesmo webhook → 1 chamada a `registrar_entrada`, status com 0 linhas fica pendente, ciclo respeita o orçamento, cifra ida e volta e AAD errado falha, salvar sem admin → `sem_acesso` |
| F2 | fundação | IA: instruções da SDR, histórico, ferramentas (`responder` com 1 a 3 bolhas, `mover_etapa`, `atualizar_contato`, `passar_para_humano`), provedores, custo, transcrição | `src/features/mensageria/ia/` | testes com o modelo falso do AI SDK: no máximo 3 bolhas; 6 passos → `limite_passos`; 401 → `chave_invalida`; custo pela faixa certa e `sem_preco`; Anthropic sem transcrição → `audio_sem_transcricao` |
| C1 a C4 | construção, 1 workflow por gateway | Adaptador completo (Meta, Zernio, Z-API, Evolution): validar, traduzir, mídia, enviar, lida/digitando, configurar webhook, montarConexao | `src/features/mensageria/gateways/<gateway>/` | testes com payloads da pesquisa (texto, áudio, imagem, eco do celular, status, grupo ignorado, contato sem telefone); `npm test` e `npm run build` passam |

## Execução

- **Em paralelo:** P0 (sessão principal, com os OKs do Davi), F1 e F2 (agentes opus 5.5, effort high, pastas diferentes). Depois, 1 revisor da fundação contra estes contratos (opus 5.5, high).
- **Construção:** 4 workflows independentes ao mesmo tempo, um por gateway (sonnet 5.5, effort medium; sobe se falhar). Cada um mexe só na própria pasta, sem worktree.
- **Revisão final:** 1 revisor do servidor (opus 5.5, xhigh), 1 corretor (high) e a checagem só do corrigido (medium). No máximo 2 rodadas.
- **Agentes:** sem MCP, ssh, docker, sudo, curl nem git; só arquivos do repo nas pastas da task, `npm test` e `npm run build`; podem ler a documentação oficial dos gateways na web. O relatório fecha com `acoes_com_efeito`.
- **Entrega (sessão principal, com OK a cada ação):** commit e push, publicar, Job definitivo, conectar um número de teste por gateway, mensagem do celular do Davi, conferência por SELECT e atualizar "Depois do remix" (Job e URL dos webhooks).
- **Riscos:**
  - limites do Worker no Lovable (medidos na prova; ver "Resultado da prova" e os limites conhecidos);
  - OGG/Opus na transcrição (testar com áudio real);
  - `routeTree.gen.ts` regenerado ao mesmo tempo pela outra sessão (regerar no build, nunca editar à mão);
  - a Meta pede app próprio e números de teste para o ponta a ponta.
