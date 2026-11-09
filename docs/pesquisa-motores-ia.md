# Pesquisa: motores de IA para a Nina nova

Copiada em 28/10/2026 do scratchpad da sessão que fez a pesquisa, sem alteração. Cada tema tem a pesquisa e, no fim, a **conferência**: quando as duas divergem, vale a conferência ("Corrigido pela conferência").


## 1. Anthropic (Claude API)

### Resumo

Sim, a Claude API serve de motor para a SDR: tem tools, imagem, PDF e campos de uso que permitem calcular o custo de cada rodada. Ela NÃO aceita áudio de entrada (nem gera áudio), então o áudio OGG/Opus do WhatsApp precisa ser transcrito por outro serviço antes de chegar ao Claude. A referência interna de 06/10 está quase toda certa, mas tem três correções importantes. (1) O Haiku 5.5 ACEITA forçar tool e aceita desligar o thinking. (2) O cabeçalho principal de autenticação agora é `Authorization: Bearer` (o `x-api-key` continua aceito como alternativa antiga) e existe a versão de API `2026-10-21`, que remove `temperature`, `top_p` e `top_k`. (3) Chaves que não estão presas a um workspace exigem o cabeçalho `anthropic-workspace-id`. Para uma SDR rápida e barata, o melhor ponto de partida é claude-haiku-5-5 com esforço `low`.

### Autenticação e validação da chave

Cabeçalhos (API overview, 28/10/2026):
- `Authorization: Bearer <chave>`: obrigatório, a menos que se use `x-api-key`. A doc chama o `x-api-key: <chave>` de "Legacy fallback for Authorization, still supported".
- `anthropic-version`: obrigatório. Versões listadas: `2026-10-21` (a mais nova, recomendada) e `2023-06-01` (ainda listada, e os exemplos da doc continuam usando). Na `2026-10-21`, mandar `temperature`, `top_p` ou `top_k` dá erro 400 em qualquer modelo.
- `content-type: application/json`.
- `anthropic-workspace-id: wrkspc_...`: obrigatório quando a chave NÃO está presa a um workspace (chave pessoal ou de conta de serviço criada para "todos os workspaces"). Sem ele, a chamada de mensagens dá 400 `invalid_request_error`: "This API key is not scoped to a workspace, so this request must include the anthropic-workspace-id header...". Um ID inválido dá 400, e um workspace sem acesso dá 404 "Workspace `<id>` not found."

Formato da chave: "Static `sk-ant-api...` secret" (os exemplos mostram `sk-ant-api03-...`). Existem três tipos: chave pessoal, chave de conta de serviço e chave de workspace (esta é a antiga). A validade é escolhida na criação (3 h, 1 dia, 7 dias, 30 dias, personalizada ou Nunca). Chave vencida dá 401 `authentication_error`.

Validar a chave sem gastar: chamar `GET /v1/models?limit=1` (ou `GET /v1/models/{id}` com o modelo escolhido). Esse endpoint não gera tokens. A resposta 200 confirma a chave. 401 indica chave inválida, revogada ou vencida. 403 indica falta de permissão. Cuidado: na listagem de modelos o `anthropic-workspace-id` é "optional", então uma chave sem workspace pode passar nesse teste e depois falhar com 400 nas mensagens. Na tela convém (a) pedir que o administrador crie a chave presa a um workspace, ou (b) ter um campo opcional "ID do workspace". Também dá para ler o cabeçalho de resposta `anthropic-workspace-id` do teste e mostrar em qual workspace a chave caiu.

O SDK TypeScript bloqueia o uso no navegador, a menos que se ative `dangerouslyAllowBrowser`. A chamada tem que sair do servidor (função do TanStack Start no Worker), nunca do front.

### Listar modelos

Listar: `GET /v1/models`. Parâmetros de busca: `limit` (padrão 20, de 1 a 1000), `after_id`, `before_id` e `lifecycle` (`active`, `deprecated` ou `retired`; sem esse parâmetro vêm os modelos `active` e `deprecated`). A paginação vem em `has_more`, `first_id` e `last_id`. Detalhe de um modelo: `GET /v1/models/{model_id}`, que aceita o id ou o apelido.

Campos de cada modelo: `id`, `type` ("model"), `display_name`, `created_at`, `lifecycle`, `deprecated_at`, `retires_at`, `line` ("haiku", "sonnet", "opus", "fable", "mythos" ou null; serve para agrupar no seletor), `max_input_tokens`, `max_tokens` e `capabilities`.

Chaves de `capabilities`: `batch`, `citations`, `code_execution`, `context_management`, `effort` (níveis `low`, `medium`, `high`, `xhigh` e `max`, cada um com `supported`), `image_input`, `pdf_input`, `server_tools` (`web_search` e `code_execution`), `structured_outputs` (indica suporte a strict) e `thinking.types` (`adaptive`, `between_tools`, `disabled` e `enabled`; `supported:false` quer dizer exatamente que mandar aquele tipo dá 400).

Como saber o que o modelo aceita:
- Imagem: `capabilities.image_input.supported`.
- PDF: `capabilities.pdf_input.supported`.
- Áudio: não existe chave para isso, porque nenhum modelo aceita áudio.
- Tools: também não existe chave. A doc diz "All current models support ... tool use".
- Forçar tool (`any`/`tool`): também não está nas capacidades. É uma lista fixa da doc: dá 400 em Opus 5.5, Sonnet 5.5, Fable 5.1 e Mythos 5.1.
- Desligar thinking: `thinking.types.disabled.supported` e `between_tools.supported`.

### Modelos sugeridos

| Modelo | Perfil | Preço por 1M tokens | Contexto | Tools | Observação |
|---|---|---|---|---|---|
| `claude-haiku-5-5` | barato e rápido | US$ 0,10 entrada / US$ 0,50 saída para prompts de até 100.000 tokens; US$ 0,50 / US$ 2,50 acima disso. Cache: leitura a US$ 0,01; gravação de 5 min a US$ 0,125; de 1 h a US$ 0,20. Acima de 100K, tudo 5 vezes mais caro | 1M de tokens de entrada, 128K de saída | sim, inclusive forçar tool (tool_choice any/tool), que pula o thinking; strict suportado | Lançado em 07/10/2026; latência 'Fastest'. Thinking adaptativo ligado por padrão e esforço padrão `medium`. A doc recomenda `low` para chat e tarefas curtas com tool. Aceita `thinking:{type:'disabled'}` com esforço `high` ou menor (com `xhigh`/`max` dá 400). O limite de 100K conta TODO o prompt, inclusive o que vem do cache: deixe o Contexto fora do system prompt e traga-o por tool. Não tem fallback automático do lado do servidor quando há recusa. Recomendação de parâmetro: não mandar temperature. |
| `claude-sonnet-5-5` | equilibrado | US$ 2 entrada / US$ 10 saída. Cache: leitura a US$ 0,10; gravação de 5 min a US$ 2,50; de 1 h a US$ 4 | 1M de entrada, 128K de saída | sim; tool_choice any/tool dá 400 (usar auto + instrução no prompt + strict:true) | Lançado em 28/09/2026; latência 'Fast'. Esforço padrão `high`; para chat a doc recomenda `medium` ou `low`. Não aceita `disabled`: o mais baixo é `thinking:{type:'between_tools'}`, que só vale com esforço low, medium ou high. Mandar temperature, top_p ou top_k dá 400. O texto escrito entre chamadas de tool volta em blocos de thinking. |
| `claude-opus-5-5` | mais capaz | US$ 4 entrada / US$ 20 saída. Cache: leitura a US$ 0,20; gravação de 5 min a US$ 5; de 1 h a US$ 8. Modo rápido (fast mode) a US$ 8 / US$ 40 | 1M de entrada, 128K de saída | sim; tool_choice any/tool dá 400 (usar auto + strict) | Thinking sempre ligado, não dá para desligar (`disabled` dá 400 em qualquer esforço). Esforço padrão `medium`. Latência 'Moderate'. Exagerado para uma SDR comum: só vale para operações de venda complexa. |
| `claude-fable-5-1` | mais capaz (topo, não recomendado para a SDR) | US$ 10 entrada / US$ 50 saída. Cache: leitura a US$ 0,25 | 1M / 128K | sim; tool_choice any/tool dá 400 | Thinking sempre ligado, esforço padrão `high`, latência 'Slower'. Caro e lento para WhatsApp. |
| `claude-haiku-4-5` | legado (não usar em projeto novo) | US$ 1 entrada / US$ 5 saída. Cache: leitura a US$ 0,10 | 200K de entrada, 64K de saída | sim, inclusive forçar | Status 'Active (legacy)', aposentadoria 'not sooner than October 15, 2026' (data já passou). Usa thinking manual (`enabled` + budget_tokens), não aceita adaptive nem effort. É 10 vezes mais caro que o Haiku 5.5. Id fixo: claude-haiku-4-5-20251001. |

### Chamada básica

POST https://api.anthropic.com/v1/messages
Cabeçalhos: Authorization: Bearer <chave> | anthropic-version: 2026-10-21 (ou 2023-06-01) | content-type: application/json | [anthropic-workspace-id: wrkspc_... se a chave não tiver workspace]

Corpo (resumido):
{
  "model": "claude-haiku-5-5",
  "max_tokens": 1024,            // obrigatório; o thinking também conta nesse limite
  "system": "...regras da SDR...",  // ou uma lista de blocos {type:"text", text, cache_control}
  "messages": [ {"role":"user","content":[...]} ],   // a conversa precisa terminar com mensagem de usuário (pré-preenchimento da resposta dá 400)
  "tools": [ ... ],
  "tool_choice": {"type":"auto"},
  "thinking": {"type":"disabled"},      // só no Haiku 5.5; no Sonnet 5.5 use "between_tools"; no Opus 5.5 omita
  "output_config": {"effort":"low"},
  "cache_control": {"type":"ephemeral"}  // cache automático do prompt
}

Outros parâmetros do corpo: metadata, stop_sequences, stream, service_tier, inference_geo, speed, container. NÃO mandar temperature, top_p nem top_k. A resposta traz id, model, role "assistant", content[] (text, thinking, tool_use...), stop_reason, stop_details e usage.

Limite de 32 MB por requisição; acima disso dá 413.

### Tool calling

Declaração: `tools[]` com `name` (no padrão ^[a-zA-Z0-9_-]{1,128}$), `description` (a doc pede de 3 a 4 frases ou mais), `input_schema` (JSON Schema) e opcionais: `strict: true`, `input_examples`, `cache_control`, `defer_loading` e `allowed_callers`. Com `strict:true`, use `additionalProperties:false`; o schema fica num cache de até 24 h e vale só o subconjunto de JSON Schema de structured outputs.

Chamada do modelo: a resposta vem com `stop_reason:"tool_use"` e um ou mais blocos `{type:"tool_use", id:"toolu_...", name, input}`. Pode vir texto antes.

Resultado: o seu código responde com uma mensagem `role:"user"` cujo content começa com os blocos `{type:"tool_result", tool_use_id, content?, is_error?}`. O `content` pode ser texto puro ou uma lista de blocos text, image, document ou search_result. Regras:
- Os resultados vêm logo depois da mensagem com os tool_use, sem nada no meio.
- Os tool_result vêm PRIMEIRO; qualquer texto vai depois deles.
- Em chamadas em paralelo, TODOS os resultados vão numa ÚNICA mensagem de usuário.
- Toda chamada recebe um tool_result, inclusive as que não foram executadas (nesse caso com `is_error:true`).
- Se algo disso falhar, o erro é "tool_use ids were found without tool_result blocks immediately after".

Paralelo: ligado por padrão. Para desligar, use `tool_choice:{type:"auto", disable_parallel_tool_use:true}`; com isso o modelo chama no máximo uma tool por resposta.

Forçar uma tool: `tool_choice` aceita auto (padrão quando há tools), any, tool ou none. `any` e `tool` dão 400 ("tool_choice: type \"tool\" and \"any\" are not supported for this model.") em Opus 5.5, Sonnet 5.5, Fable 5.1 e Mythos 5.1. Nesses modelos, use auto + instrução no prompt + `strict:true`. O Haiku 5.5 e o Opus 5 aceitam forçar, mas aí o modelo pula o thinking.

Thinking com tools: dentro do mesmo laço de tools, devolva os blocos `thinking` e `redacted_thinking` do turno do assistente EXATAMENTE como vieram (inclusive com `signature` e texto vazio). Se forem alterados, dá 400.

Custo fixo das tools: elas acrescentam um prompt de sistema de 286 tokens nos modelos 5.5 (com auto/none), além das definições das próprias tools.

### Exemplo de ida e volta

```
1) PEDIDO
{"model":"claude-haiku-5-5","max_tokens":1024,"output_config":{"effort":"low"},"thinking":{"type":"disabled"},
 "system":"Você é a SDR da Empresa X...","cache_control":{"type":"ephemeral"},
 "tools":[{"name":"mover_etapa","description":"Move o lead para outra etapa do funil. Use quando...","strict":true,
   "input_schema":{"type":"object","properties":{"etapa":{"type":"string","enum":["qualificado","reuniao","perdido"]},"motivo":{"type":"string"}},"required":["etapa","motivo"],"additionalProperties":false}}],
 "messages":[{"role":"user","content":[{"type":"text","text":"[lote] Oi! Quero agendar uma demo amanhã"}]}]}

2) RESPOSTA COM CHAMADA
{"id":"msg_...","role":"assistant","stop_reason":"tool_use","stop_details":null,
 "content":[{"type":"text","text":"Perfeito!"},
            {"type":"tool_use","id":"toolu_01A","name":"mover_etapa","input":{"etapa":"reuniao","motivo":"pediu demo"}}],
 "usage":{"input_tokens":812,"cache_creation_input_tokens":0,"cache_read_input_tokens":0,"output_tokens":41,"output_tokens_details":{"thinking_tokens":0}}}

3) DEVOLUÇÃO DO RESULTADO (mesmos system/tools; o histórico só cresce)
"messages":[
 {"role":"user","content":[{"type":"text","text":"[lote] Oi! Quero agendar uma demo amanhã"}]},
 {"role":"assistant","content":[ ...os mesmos blocos do passo 2, sem alterar... ]},
 {"role":"user","content":[{"type":"tool_result","tool_use_id":"toolu_01A","content":"ok: lead movido para reuniao"}]}]
Se a tool falhar: {"type":"tool_result","tool_use_id":"toolu_01A","is_error":true,"content":"Etapa bloqueada: lead sem e-mail. Peça o e-mail."}

4) A RESPOSTA FINAL vem com stop_reason "end_turn" e o texto que vai para o WhatsApp.
```

### Mídia de entrada

IMAGEM: bloco `{type:"image", source:{...}}` no content da mensagem de usuário (ou dentro de um tool_result). Há três tipos de origem:
- `{type:"base64", media_type, data}`;
- `{type:"url", url}`;
- `{type:"file", file_id}` (Files API).
Formatos aceitos: image/jpeg, image/png, image/gif e image/webp (de GIF animado, só o primeiro quadro). Limites: até 10 MB por imagem em base64 e até 8000x8000 px. Até 600 imagens por requisição (100 em modelos de 200K). Acima de 20 imagens vale um limite mais estrito (fique em até 2000 px). Custo: ⌈largura/28⌉ × ⌈altura/28⌉ tokens. Nos modelos 4.7 e posteriores a imagem é reduzida até 2576 px no lado maior e 4.784 tokens. Exemplo: uma foto de 1000x1000 custa 1.296 tokens, cerca de US$ 0,00013 no Haiku 5.5. A doc recomenda pôr a imagem antes do texto.

PDF / DOCUMENTO: bloco `{type:"document", source:{...}}`. Tipos de origem: base64 com media_type "application/pdf", text "text/plain", content, url e file. Use `capabilities.pdf_input` para saber se o modelo aceita.

ÁUDIO: NÃO É ACEITO. A lista de tipos de bloco do content (text, image, document, search_result, thinking, tool_use, tool_result, blocos de tools do servidor e container_upload) não tem tipo de áudio. As páginas dos modelos dizem "Input → output: Text and images → text". Portanto o OGG/Opus do WhatsApp precisa ser transcrito ANTES por outro serviço, e a transcrição entra como texto na rodada (ex.: "[áudio transcrito] ..."). Qual serviço de transcrição usar está fora deste tema. Se o administrador escolher Anthropic como motor, ainda vai precisar de uma segunda chave, de outro provedor, só para transcrever.

### Áudio de saída

Não existe. A Claude API só gera texto (e chamadas de tool). Para responder com áudio no WhatsApp seria preciso um serviço de voz (TTS) de outro provedor, fora do escopo deste motor.

### Limites e erros

Erros (o corpo vem como {type:"error", error:{type, message}, request_id}):
- 400 `invalid_request_error`: inclui tool_choice proibido, thinking inválido, prefill, temperature, workspace ausente e também o caso de atingir um limite de gasto definido por VOCÊ (mensagem "You have reached your specified API usage limits").
- 401 `authentication_error`: chave inválida, revogada ou vencida.
- 402 `billing_error`.
- 403 `permission_error`.
- 404 `not_found_error`.
- 409 `conflict_error`.
- 413 `request_too_large`: acima de 32 MB.
- 429 `rate_limit_error`.
- 500 `api_error`.
- 504 `timeout_error`.
- 529 `overloaded_error`: API sobrecarregada no geral.

Dois tipos de 429:
(a) limite de taxa: vem com o cabeçalho `retry-after` (segundos de espera);
(b) teto mensal de gasto da faixa da conta: SEM `retry-after`, com `error.details.error_code: "enforced_spend_limit_reached"`. Esse não adianta tentar de novo até o mês virar ou a faixa subir; mostrar ao administrador.

Cabeçalhos de limite de taxa: `retry-after` e `anthropic-ratelimit-{requests|tokens|input-tokens|output-tokens}-{limit|remaining|reset}` (o reset vem em RFC 3339), além de `anthropic-priority-*` (só para o nível Priority). Cada resposta traz também `request-id`, `anthropic-organization-id` e `anthropic-workspace-id`.

Limites da faixa Start (por modelo): 1.000 requisições por minuto, 2.000.000 de tokens de entrada por minuto e 400.000 tokens de saída por minuto para Haiku 5.5, Sonnet 5.5 e Opus 5.5 (o Fable 5.x tem 1.000 / 500K / 100K). Teto mensal por faixa: Start US$ 500, Build US$ 1.000, Scale US$ 200.000. Tokens lidos do cache NÃO contam no limite de entrada por minuto. Contas novas podem começar na faixa 'Evaluation', com limites menores.

SDK: tenta de novo 2 vezes, com espera crescente, em erro de conexão, 408, 409, 429 e >=500 (`maxRetries`). O tempo limite padrão é 10 min.

Recusa: NÃO é erro HTTP. Vem com status 200, `stop_reason:"refusal"` e `stop_details:{type:"refusal", category:"cyber"|"bio"|"frontier_llm"|"reasoning_extraction"|"general_harms"|null, explanation}`. Existe fallback automático no servidor (beta, cabeçalho `anthropic-beta: server-side-fallback-2026-07-01`, corpo `fallbacks:"default"`), mas ele só refaz algumas categorias e não existe para o Haiku 5.5. Outros valores de `stop_reason`: end_turn, max_tokens, stop_sequence, tool_use, pause_turn e model_context_window_exceeded.

### Custo e uso

Objeto `usage` da resposta:
- `input_tokens`: só o que vem DEPOIS do último ponto de cache;
- `cache_creation_input_tokens`;
- `cache_read_input_tokens`;
- `cache_creation.ephemeral_5m_input_tokens` / `ephemeral_1h_input_tokens`;
- `output_tokens`: inclui o thinking, mesmo quando o texto do thinking não volta;
- `output_tokens_details.thinking_tokens`: só para observar, já está dentro de output_tokens;
- `server_tool_use` (web_search_requests / web_fetch_requests);
- `service_tier`, `inference_geo` e `speed`.
Total de entrada = input_tokens + cache_creation_input_tokens + cache_read_input_tokens.

Cache do prompt:
- Automático: `cache_control:{type:"ephemeral"}` no nível de cima do corpo. Ou manual: até 4 pontos de cache por requisição.
- Duração padrão de 5 min, renovada a cada uso. Também há 1 h, com `{type:"ephemeral", ttl:"1h"}`.
- Tamanho mínimo de 512 tokens nos modelos 5.5 e no Opus 5 (Sonnet 5: 1.024; Haiku 4.5: 4.096). Abaixo disso não há cache e não aparece erro.
- Ordem do prefixo: tools, depois system, depois messages. Mudar as tools invalida tudo. Mudar tool_choice, imagens, configuração do thinking ou o esforço no nível de cima invalida as mensagens.
- Preços: gravação de 5 min = 1,25x a entrada; de 1 h = 2x; leitura = 0,1x (0,05x no Opus 5.5 e no Sonnet 5.5; 0,025x no Fable 5.1).

Custo de UMA chamada (preços por 1M de tokens):
custo = input_tokens×P_in + ephemeral_5m×1,25×P_in + ephemeral_1h×2×P_in + cache_read×P_leitura + output_tokens×P_out.
No Haiku 5.5, escolha a tabela pela soma (input + cache_creation + cache_read): se passar de 100.000 tokens, a chamada inteira vai pela tabela cara.
Se usar inference_geo "us", multiplique por 1,1. Custo de UMA RODADA = soma de todas as chamadas do laço de tools daquela rodada (cada ida e volta de tool é uma nova cobrança e reenvia todo o histórico). Busca na web do servidor custa US$ 10 a cada 1.000 buscas, mas não vamos usar.

Exemplo no Haiku 5.5: 3.000 tokens de entrada sem cache + 500 de saída custam 3000×0,10/1e6 + 500×0,50/1e6 = US$ 0,00055.

### Pegadinhas

- O Claude NÃO transcreve áudio. Com Anthropic como motor, o áudio do WhatsApp ainda precisa de outro provedor de transcrição (e de outra chave). Isso precisa aparecer na tela de configuração.
- Chave sem workspace: GET /v1/models pode responder 200 (lá o cabeçalho de workspace é opcional) e depois todas as mensagens darem 400 por falta do `anthropic-workspace-id`. Oriente o administrador a criar a chave presa a um workspace, ou ofereça um campo de workspace.
- Versão 2026-10-21 e Sonnet 5.5: `temperature`, `top_p` e `top_k` dão 400. No Haiku 5.5 a doc manda omitir. Se o código for comum aos três motores, nunca mande temperature para a Anthropic.
- Forçar tool (tool_choice any/tool) dá 400 no Opus 5.5, Sonnet 5.5 e Fable 5.1, mas funciona no Haiku 5.5. Não dá para depender de forçar tool para 'sempre registrar algo'. Use auto + instrução no prompt + strict, e confira no código.
- Desligar o thinking muda conforme o modelo: Haiku 5.5 usa `disabled` (só com esforço até high); Sonnet 5.5 usa `between_tools` (`disabled` dá 400; e com xhigh/max dá 400); Opus 5.5 e Fable 5.1 não desligam. Monte o pedido a partir de `capabilities.thinking.types` do modelo escolhido.
- Os blocos de thinking ficam presos ao modelo, à conversa e à CONTA que os gerou. Se o administrador trocar de chave, de modelo ou de motor no meio de uma conversa, os blocos antigos são descartados ou dão erro. Contas criadas a partir de 31/08/2026 recebem 400 ao reenviar um bloco de thinking depois de editar o histórico anterior. Abordagem segura: dentro do laço de tools, devolva os blocos intactos; ao terminar a rodada, guarde no banco só o texto final e as tools executadas, sem os blocos de thinking.
- Com o lote de mensagens do lead: não reescreva nem junte mensagens antigas do histórico depois que elas já tiveram resposta. Acrescente sempre no fim (isso também preserva o cache).
- Pré-preenchimento da resposta do assistente dá 400 nos modelos 4.6 e posteriores. A conversa enviada sempre termina com mensagem de usuário (ou com tool_result).
- No Sonnet 5.5 e no Opus 5.5, o texto entre chamadas de tool volta em blocos `thinking` (vazios com o display padrão 'omitted'). Mande para o WhatsApp só os blocos `type:'text'` da resposta final, nunca o thinking.
- Haiku 5.5: um prompt acima de 100K tokens (cache incluído) custa 5 vezes mais na chamada inteira. Não ponha a base de conhecimento (Contexto) no system prompt: traga só os trechos relevantes pela tool de busca.
- O cache dura 5 min. Lead que responde depois disso perde o cache, e a próxima chamada paga a gravação de novo (1,25x). Avalie a duração de 1 h (2x na gravação) só se as respostas costumam chegar entre 5 e 60 min.
- Mudar o esforço (`output_config.effort`) ou o thinking no nível de cima entre chamadas invalida o cache das mensagens. Escolha um valor por agente e mantenha.
- `max_tokens` inclui o thinking: com um valor baixo e o thinking ligado, a resposta pode cortar com stop_reason 'max_tokens' antes do texto ou no meio de uma tool. Trate esse caso.
- Recusa vem com HTTP 200 e stop_reason 'refusal', não como erro. O código precisa tratar isso (ex.: passar para humano). O Haiku 5.5 não tem fallback no servidor.
- 429 de teto mensal (`enforced_spend_limit_reached`) vem sem retry-after. Repetir não resolve; avise o administrador. O limite de gasto que o próprio administrador define vem como 400, não 429.
- O Haiku 4.5 é legado (aposentadoria 'not sooner than 15/10/2026'). Não ofereça como padrão. O seletor deve ler `lifecycle` e esconder ou avisar sobre modelos `deprecated`.
- Imagem do WhatsApp: a URL de mídia da Evolution/WhatsApp provavelmente exige autenticação, então a origem `url` (a Anthropic baixa a imagem) tende a falhar. Prefira baixar no servidor e mandar em base64 (até 10 MB).
- O SDK TS bloqueia o navegador. A chave colada na tela precisa ir para o banco e ser usada só no servidor (Worker), nunca devolvida ao front depois de salva (mostrar só 'sk-ant-...xxxx').

### Incertezas da pesquisa

- Que GET /v1/models é gratuito não está escrito na doc. A conclusão vem de o endpoint não gerar tokens, e não achei preço para ele. Também não confirmei se /v1/messages/count_tokens é gratuito.
- Não confirmei se o Haiku 5.5 dá 400 com `temperature` usando a versão `2023-06-01`. A doc só diz 'Omit'. Na versão `2026-10-21`, dá 400 em todos os modelos.
- Não confirmei a versão exata (número) do pacote @anthropic-ai/sdk no npm. A doc diz que a versão 1.0.0 é a primeira que manda `anthropic-version: 2026-10-21`. Que ele roda em Cloudflare Workers e Nitro v2.6+ está confirmado; o comportamento no build específico do Lovable/TanStack não foi testado.
- Contexto e janela de saída do Sonnet 5 e do Opus 5 (legados) não estão confirmados nesta pesquisa. Preços confirmados: Sonnet 5 US$ 2/10 e Opus 5 US$ 5/25.
- Não li a página inteira de recusas: as regras de como continuar a conversa depois de uma recusa e de como ela é cobrada não estão detalhadas aqui. Sei que a cobrança depende da categoria e que a recusa conta no limite de taxa.
- Que a URL de mídia do WhatsApp/Evolution exige autenticação (e por isso a origem `url` falharia) é inferência minha, não está na doc da Anthropic.
- Os valores de exemplo das respostas de /v1/models na doc são genéricos (ex.: line 'haiku' para o Opus 5.5, max_tokens 0). A chamada real precisa ser lida em execução; não confiar no exemplo.
- Os limites da faixa 'Evaluation' (contas novas) não são publicados. Uma conta recém-criada pode ter limites abaixo dos da faixa Start.

### Fontes

- [Models overview](https://platform.claude.com/docs/en/about-claude/models/overview)
- [Claude Haiku 5.5 (visão geral e preços)](https://platform.claude.com/docs/en/models/haiku-5-5/overview)
- [Claude Sonnet 5.5 (visão geral)](https://platform.claude.com/docs/en/models/sonnet-5-5/overview)
- [What's new in Claude Sonnet 5.5](https://platform.claude.com/docs/en/models/sonnet-5-5/whats-new-sonnet-5-5)
- [Claude Opus 5.5 (visão geral)](https://platform.claude.com/docs/en/models/opus-5-5/overview)
- [Claude Haiku 4.5 (legado)](https://platform.claude.com/docs/en/models/haiku-4-5/overview)
- [Pricing](https://platform.claude.com/docs/en/about-claude/pricing)
- [Effort](https://platform.claude.com/docs/en/build-with-claude/effort)
- [Thinking](https://platform.claude.com/docs/en/build-with-claude/thinking)
- [Define tools (tool_choice, forçar tool)](https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools)
- [Handle tool calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls)
- [Parallel tool use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use)
- [Strict tool use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/strict-tool-use)
- [List Models](https://platform.claude.com/docs/en/api/models/list)
- [Get a Model](https://platform.claude.com/docs/en/api/models/retrieve)
- [Messages API – create (blocos, usage, stop_reason)](https://platform.claude.com/docs/en/api/messages/create)
- [API overview (cabeçalhos, limites de tamanho)](https://platform.claude.com/docs/en/api/overview)
- [Versions (anthropic-version)](https://platform.claude.com/docs/en/api/versioning)
- [Authentication (tipos de chave, workspace, validade)](https://platform.claude.com/docs/en/manage-claude/authentication)
- [Claude API errors](https://platform.claude.com/docs/en/api/errors)
- [Rate limits](https://platform.claude.com/docs/en/api/rate-limits)
- [Vision](https://platform.claude.com/docs/en/build-with-claude/vision)
- [Prompt caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)
- [Refusals and fallback](https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback)
- [TypeScript SDK](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/typescript)
- [Sonix – Can Claude transcribe audio (só como indício, não usado como prova)](https://sonix.ai/ai/can-claude-transcribe-audio/) (não oficial)

### Conferência

**Veredito.** Sim, a pesquisa é confiável no essencial. Batem com a documentação oficial atual os ids de modelo, os preços (inclusive a faixa de 100K do Haiku 5.5 e os preços de cache), os cabeçalhos, os endpoints, o formato de tools e tool_result, a lista de modelos que recusam forçar tool, os erros, os limites da faixa Start e a falta de áudio. Encontrei 3 correções pontuais e lacunas de produto que pesam para uma tela onde a chave é colada.

**Corrigido pela conferência** (vale sobre o texto da pesquisa):

- **Pesquisa dizia:** Na listagem de modelos o cabeçalho anthropic-workspace-id é 'optional'. Por isso uma chave sem workspace pode passar no teste GET /v1/models e depois falhar com 400 nas mensagens.
  **Correção:** A premissa está errada. A referência marca o cabeçalho como 'optional' com o MESMO texto em GET /v1/models, em GET /v1/models/{id} e em POST /v1/messages: 'Only needed for credentials that can act on more than one Workspace'. A página de autenticação diz que, para chave não presa a workspace, o cabeçalho é obrigatório 'for each request'. Pela doc, o teste de modelos também exige o cabeçalho para esse tipo de chave. O comportamento real sem o cabeçalho não foi testado. A recomendação (pedir chave presa a um workspace ou ter um campo de workspace) continua valendo.
  **Fonte:** https://platform.claude.com/docs/en/manage-claude/authentication#select-a-workspace ; https://platform.claude.com/docs/en/api/models/list ; https://platform.claude.com/docs/en/api/messages/create
- **Pesquisa dizia:** Não está confirmado se o Haiku 5.5 dá 400 com temperature na versão 2023-06-01; a doc só diz 'Omit'. O 400 garantido seria só na 2026-10-21 e no Sonnet 5.5.
  **Correção:** A tabela de parâmetros descontinuados diz que, nas versões anteriores à 2026-10-21, temperature, top_p e top_k já dão 400 quando têm valor diferente do padrão em Claude 4.7 e posteriores. Isso inclui Haiku 5.5, Sonnet 5.5 e Opus 5.5. Na 2026-10-21, dão 400 em qualquer modelo e com qualquer valor. Conclusão: nunca mande esses parâmetros para a Anthropic, seja qual for a versão.
  **Fonte:** https://platform.claude.com/docs/en/about-claude/model-deprecations#api-parameter-deprecations
- **Pesquisa dizia:** No Sonnet 5.5 e no Opus 5.5, o texto entre chamadas de tool volta em blocos thinking, vazios no display padrão 'omitted'.
  **Correção:** Isso vale no modo adaptive com display 'omitted' e atinge também Fable 5.1, Mythos 5.1 e Fable 5. Mas no Sonnet 5.5 com thinking:{type:'between_tools'}, que é a configuração que a própria pesquisa recomenda para ele, os avisos de progresso entre tools voltam COM texto de resumo, não vazios. Além disso, between_tools não aceita display, budget_tokens nem block_binding (dá 400). A regra de mandar ao WhatsApp só os blocos type:'text' continua certa.
  **Fonte:** https://platform.claude.com/docs/en/build-with-claude/thinking#progress-updates-between-tool-calls

**Não confirmado:**

- Se GET /v1/models (e /v1/models/{id}) é gratuito: nenhuma página de preço cita esses endpoints.
- O que GET /v1/models responde, na prática, a uma chave não presa a workspace e sem o cabeçalho: a doc indica que o cabeçalho é obrigatório, mas não mostra o erro desse endpoint.
- Tipos de origem do bloco document além de base64 PDF e text/plain (content, url, file): não reconferi.
- O que acontece quando um bloco de thinking é reenviado com chave de OUTRA conta/organização (erro ou descarte). A doc diz apenas que os blocos do Haiku 5.5 'work only in the account that produced them, or in an account linked to it' e que um bloco de modelo que o modelo de destino não consegue ler é descartado.
- A versão atual do pacote @anthropic-ai/sdk no npm. A doc só diz que 1.0.0 é a primeira versão principal que manda anthropic-version 2026-10-21. O suporte a Cloudflare Workers e Nitro 2.6+ está confirmado; o build específico do Lovable/TanStack não.
- Que a URL de mídia da Evolution/WhatsApp exige autenticação (é inferência da pesquisa).
- Os limites da faixa Evaluation de contas novas: a doc diz só que são menores que os padrões.
- Se uma chave comum consegue ler a própria data de expiração. O campo expires_at aparece na Admin API (List/Retrieve API Keys).
- Janela de contexto e saída máxima do Sonnet 5 e do Opus 5 (legados).

**Lacunas que importam para o desenho:**

- Tipo de chave: a doc recomenda chave de conta de serviço para trabalho compartilhado ou automático. A chave pessoal 'acts as you' e para de funcionar quando a pessoa sai da organização. Toda chave pode ser criada com validade (3 h, 1, 7 ou 30 dias, personalizada ou Nunca), e chave vencida dá 401 sem aviso para o app. A tela deve orientar: conta de serviço, presa a um workspace, com validade conhecida. E deve tratar 401 avisando o administrador. Fonte: https://platform.claude.com/docs/en/manage-claude/authentication#key-types
- Validação mais fiel e gratuita: POST /v1/messages/count_tokens 'is free to use'. Ele tem limite próprio (Start 5.000 RPM), separado do de mensagens, e aceita o mesmo corpo de /v1/messages. Assim testa de uma vez a chave, o modelo escolhido, as tools e o tool_choice (o 400 de forçar tool no Opus/Sonnet 5.5 também sai nele). Ele não aceita imagem por url/file. Fontes: https://platform.claude.com/docs/en/build-with-claude/token-counting#pricing-and-rate-limits e https://platform.claude.com/docs/en/api/errors#forced-tool-use-not-supported
- O seletor de modelo por lifecycle não basta. O campo só tem active, deprecated e retired, e o Haiku 4.5 (legado, com aposentadoria 'not sooner than' 15/10/2026, data já passada) aparece como Active. A listagem também traz Opus 4.5 a 4.8, Sonnet 4.6, Sonnet 5, Opus 5 e Fable 5. Precisa de lista curada ou de regra por line + created_at. Modelo deprecated é 'closed to new adopters': um remix feito por organização nova não consegue usá-lo (o Sonnet 4.5 aposenta em 30/11/2026). Fontes: https://platform.claude.com/docs/en/api/models/list e https://platform.claude.com/docs/en/about-claude/model-deprecations
- Conflito entre duas recomendações da pesquisa: 'guardar só o texto final, sem os blocos de thinking' e 'só acrescentar no fim, para preservar o cache'. A tabela do cache diz que blocos de thinking descartados invalidam o cache das mensagens a partir da posição deles. No Haiku 5.5, os blocos de turnos anteriores ficam preservados no contexto. Então tirar os blocos faz cada rodada nova pagar de novo a gravação a partir da rodada anterior. Opções: guardar os blocos intactos enquanto modelo e chave não mudam, ou usar thinking disabled no Haiku 5.5. Fontes: https://platform.claude.com/docs/en/build-with-claude/prompt-caching e https://platform.claude.com/docs/en/build-with-claude/thinking#preserving-thinking-blocks
- Haiku 5.5 com esforço low: a doc avisa que, em prompts longos de agente, ele tende mais a pular uma busca, parar cedo ou pular uma checagem. Com thinking disabled e saída em JSON, pode pular uma tool de que precisa. Para uma SDR que deve consultar o Contexto antes de responder, comparar low com medium antes de fixar. Fontes: https://platform.claude.com/docs/en/build-with-claude/effort#recommended-effort-levels-for-claude-haiku-5-5 e https://platform.claude.com/docs/en/build-with-claude/thinking
- Custo e inference_geo: se o pedido omitir inference_geo, vale o padrão do workspace (default_inference_geo). Se o workspace do cliente estiver em 'us', tudo custa 1,1x, inclusive a faixa acima de 100K do Haiku 5.5. O cálculo deve ler usage.inference_geo, service_tier e speed da resposta, sem supor 'global'. Fontes: https://platform.claude.com/docs/en/api/messages/create e https://platform.claude.com/docs/en/about-claude/pricing#data-residency-pricing
- Teto de gasto: o SDK repete sozinho também o 429 do teto mensal (a doc diz que as tentativas automáticas falham até o acesso voltar). O código precisa detectar error.details.error_code = 'enforced_spend_limit_reached' e não repetir. O limite definido pelo próprio administrador num workspace vem como 400, com a mensagem 'You have reached your specified workspace API usage limits'. Fonte: https://platform.claude.com/docs/en/api/rate-limits#reaching-your-spend-cap
- Comparar custo entre motores: o Haiku 5.5 usa o tokenizador novo (desde o 4.7), que gera cerca de 30% mais tokens que o Haiku 4.5 para o mesmo texto. Comparar custo com OpenAI ou OpenRouter pelo preço por token engana; meça com texto real. Fonte: https://platform.claude.com/docs/en/models/haiku-5-5/overview
- Recusa por 'reasoning_extraction': no Opus 5.5, Sonnet 5.5 e Fable, pedir 'raciocínio', 'thinking' ou 'trace' em campo de tool ou de JSON pode gerar recusa. Essa categoria é cobrada mesmo antes de qualquer saída e não tem modelo reserva. Os campos das tools da SDR devem pedir 'motivo' ou 'explicação curta', nunca 'raciocínio'. Fonte: https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback
- Injeção de instrução: as mensagens do lead e os trechos devolvidos pela busca no Contexto são conteúdo não confiável. A doc manda mantê-los em tool_result ou em mensagem de usuário, nunca no system. As tools com efeito (mover etapa, mandar mídia, passar para humano) precisam de checagem no código. Fonte: https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls
- Imagem em base64 é reenviada inteira em cada chamada do laço de tools e em cada rodada. Isso pesa no limite de 32 MB, e acima de 20 imagens por pedido vale o limite de 2000 px. Para histórico longo, avaliar guardar uma descrição em texto ou usar a Files API (não conferi se ela exige cabeçalho beta). Fonte: https://platform.claude.com/docs/en/build-with-claude/vision
- Não verificados nesta conferência: retenção de dados e LGPD (política de retenção, ZDR) e os limites de tempo e CPU do Cloudflare Worker para um laço de várias chamadas de tool (o timeout padrão do SDK é 10 min).

---

## 2. OpenAI

### Resumo

A OpenAI serve como motor: use a Responses API (POST /v1/responses), que a doc recomenda para todo projeto novo. A Chat Completions continua suportada e sem data de desligamento, mas os modelos topo (gpt-6-astra e gpt-6.1-sol) só aceitam ferramentas pela Responses. Para a SDR, o modelo barato atual é o gpt-6-luna (US$ 0,10 de entrada e US$ 0,50 de saída por milhão de tokens, aceita imagem e ferramentas). O ponto fraco é o áudio: a transcrição (gpt-transcribe, US$ 0,0045/min) não lista OGG/Opus entre os formatos aceitos, e todo o TTS (texto para voz) atual está descontinuado, com desligamento em 06/01/2027.

### Autenticação e validação da chave

Cabeçalho `Authorization: Bearer <chave>` (oficial). `OpenAI-Organization` e `OpenAI-Project` são opcionais: a doc diz que servem para quem está em mais de uma organização ou usa chave de usuário legada. Com chave de projeto, que é o caso normal, não precisa. Formato da chave: a doc oficial não descreve. Fontes não oficiais (fórum e GitGuardian) dizem que as novas começam com `sk-proj-` (há também `sk-svcacct-` e `sk-None-`) e podem ter cerca de 164 caracteres. Por isso a tela NÃO deve validar por prefixo ou tamanho, só checar se o valor começa com "sk-". Como validar sem gastar: `GET https://api.openai.com/v1/models` com a chave. 200 = chave válida; 401 = chave errada ou revogada. Esse endpoint não gera tokens, então não tem custo por uso (a doc não diz "grátis" com essas palavras, mas não há cobrança por token nele). Ressalva: ele não prova que a conta tem crédito. Falta de crédito só aparece numa chamada real, como 429 `insufficient_quota`/`credit_balance_exhausted`. A doc proíbe expor a chave no navegador: a tela só envia a chave ao servidor (salvar), e as chamadas à OpenAI saem do servidor. O SDK bloqueia uso no navegador por padrão (`dangerouslyAllowBrowser`). Revogação de chave vale em segundos.

### Listar modelos

`GET /v1/models` devolve `{object:"list", data:[{id, object:"model", created, owned_by, shutdown_date}]}`. NÃO traz capacidades (ferramentas, imagem, áudio), contexto nem preço. O único dado útil a mais é `shutdown_date` (data de desligamento ou null). A lista também mistura modelos de embeddings, imagem, TTS, realtime e outros. Para saber se o modelo aceita ferramentas e imagem e quanto custa, só a página de cada modelo (developers.openai.com/api/docs/models/<id>) e a de preços. Recomendação: o app mantém uma tabela própria com os modelos de chat suportados (id, perfil, preço, aceita imagem/ferramentas) e usa o /v1/models só para cruzar com o que a chave enxerga e para avisar quando houver `shutdown_date`. Obs.: platform.openai.com/docs agora redireciona (301) para developers.openai.com/api/docs.

### Modelos sugeridos

| Modelo | Perfil | Preço por 1M tokens | Contexto | Tools | Observação |
|---|---|---|---|---|---|
| `gpt-6-luna` | barato e rápido | US$ 0,10 entrada / US$ 0,50 saída (cache lido US$ 0,01; escrita em cache US$ 0,125) | 1.050.000 tokens (entrada máx. 922k; saída máx. 128k) | sim (Responses e Chat Completions; na Chat Completions, ferramentas só com reasoning effort 'none') | Entrada de texto e imagem, saída só texto. Raciocínio: none/low/medium(padrão)/high/xhigh/max. É o substituto oficial de gpt-4o-mini, gpt-4.1 e gpt-4.1-mini. Limites no tier Build: 5.000 req/min e 2M tokens/min. |
| `gpt-6.1-terra` | equilibrado | US$ 1 entrada / US$ 5 saída (cache lido US$ 0,05; escrita em cache US$ 1,25) | 1.050.000 tokens (saída máx. 128k) | sim | Entrada de texto e imagem. Raciocínio: none/low/medium(padrão)/high/xhigh/max. A página não recomenda o uso explicitamente: descreve como rápido e eficiente. |
| `gpt-6.1-sol` | mais capaz (custo médio) | US$ 2 entrada / US$ 10 saída (cache lido US$ 0,10; escrita em cache US$ 2,50) | 1.050.000 tokens (saída máx. 128k) | sim, mas só pela Responses API | Não aceita reasoning effort 'none' nem 'minimal' (padrão medium), então sempre há tokens de raciocínio, cobrados como saída. Entrada de texto e imagem. |
| `gpt-6-astra` | mais capaz (topo) | US$ 10 entrada / US$ 50 saída (cache lido US$ 1) | 1.050.000 tokens (saída máx. 128k) | sim, mas só pela Responses API | Recusa reasoning effort 'none' com HTTP 400. Caro para uma SDR; listar só como opção avançada. |
| `gpt-5.4-mini` | barato (geração anterior) | US$ 0,75 entrada / US$ 4,50 saída (cache lido US$ 0,075) | 400.000 tokens (entrada máx. 272k; saída máx. 128k) | sim (Responses e Chat Completions) | Sem aviso de descontinuação na página. Raciocínio padrão 'none'. Fica mais caro que o gpt-6-luna: só vale se a qualidade for melhor nos testes. Evitar gpt-4o, gpt-4o-mini, gpt-4.1*, gpt-5, gpt-5-mini e gpt-5-nano: todos têm desligamento marcado entre 23/10/2026 e 14/01/2027. |

### Chamada básica

Recomendado: `POST https://api.openai.com/v1/responses` com `{model, instructions (prompt de sistema; precisa ir em TODA chamada, não é herdado), input (string ou lista de itens: mensagens role user/assistant com content [input_text, input_image, input_file], mais itens function_call / function_call_output), tools, tool_choice, parallel_tool_calls, max_output_tokens, reasoning:{effort}, store}`. A resposta traz `output[]` com itens tipados (message, reasoning, function_call), o atalho `output_text` no SDK, mais `status` e `usage`. Como o histórico já fica no nosso banco, sugiro `store:false` e reenviar o histórico a cada rodada, em vez de `previous_response_id` (que cobra de novo os tokens anteriores como entrada e guarda dados na OpenAI). Alternativa: `POST /v1/chat/completions` com `{model, messages:[{role:system|user|assistant|tool,...}], tools, tool_choice, max_completion_tokens}` (`max_tokens` está obsoleto); a resposta vem em `choices[0].message`.

### Tool calling

RESPONSES API (recomendada). Declaração: `tools:[{type:"function", name, description, parameters:<JSON Schema>, strict:true}]`, sem o envelope `function`. Chamada: em `output[]` vem `{type:"function_call", id:"fc_...", call_id:"call_...", name, arguments:"<string JSON>"}`. É preciso fazer parse de `arguments`, e pode vir zero, uma ou várias chamadas. Devolução: num novo POST, o `input` leva o que já existia + TODOS os itens de `output` da resposta anterior (inclusive os itens `reasoning`, obrigatório em modelos de raciocínio; com store:false eles vêm com `encrypted_content`) + `{type:"function_call_output", call_id, output:"<string>"}` para cada chamada. A ligação entre chamada e resultado é pelo `call_id`, não pelo `id`. `output` pode ser texto/JSON ou uma lista de imagens/arquivos. Paralelo: ligado por padrão; `parallel_tool_calls:false` limita a no máximo uma chamada por turno. Forçar: `tool_choice` = "auto" (padrão), "required", "none", `{type:"function", name:"x"}` ou `{type:"allowed_tools", mode:"auto"|"required", tools:[{type:"function", name}]}`; este último restringe as ferramentas sem mudar a lista e preserva o cache. Strict: exige `additionalProperties:false` em todo objeto e TODAS as propriedades em `required` (opcional = tipo `["string","null"]`). Com strict:true e schema fora da regra, a requisição é rejeitada. Se `strict` for omitido, a Responses tenta ativar e, não conseguindo, cai para não estrito. Boas práticas da doc: menos de 20 funções por turno (sugestão, não limite rígido); `tool_search`/`defer_loading` para muitas ferramentas (gpt-5.4+). CHAT COMPLETIONS. Declaração: `tools:[{type:"function", function:{name (a-z, A-Z, 0-9, _ e -, até 64 caracteres), description, parameters, strict}}]`, com strict desligado por padrão. Chamada: `choices[0].message.tool_calls[{id, type:"function", function:{name, arguments:"<string>"}}]` com `finish_reason:"tool_calls"`. Devolução: devolver a mensagem assistant com as tool_calls + `{role:"tool", tool_call_id:<id>, content:"..."}` para cada uma. `tool_choice` forçado = `{type:"function", function:{name}}`. Restrições: gpt-6-astra e gpt-6.1-sol não usam ferramentas aqui; no gpt-6-luna, só com reasoning effort none.

### Exemplo de ida e volta

```
1) IDA: POST /v1/responses {"model":"gpt-6-luna","store":false,"instructions":"Você é a SDR da Empresa X...","input":[{"role":"user","content":[{"type":"input_text","text":"Oi, quero saber o preço. Meu nome é Ana"}]}],"tools":[{"type":"function","name":"atualizar_contato","description":"Atualiza dados do lead","parameters":{"type":"object","properties":{"nome":{"type":["string","null"]},"email":{"type":["string","null"]}},"required":["nome","email"],"additionalProperties":false},"strict":true},{"type":"function","name":"buscar_contexto","description":"Busca na base de conhecimento","parameters":{"type":"object","properties":{"consulta":{"type":"string"}},"required":["consulta"],"additionalProperties":false},"strict":true}]}
2) RESPOSTA: {"id":"resp_1","status":"completed","output":[{"type":"reasoning","id":"rs_1","encrypted_content":"..."},{"type":"function_call","id":"fc_1","call_id":"call_A","name":"atualizar_contato","arguments":"{\"nome\":\"Ana\",\"email\":null}"},{"type":"function_call","id":"fc_2","call_id":"call_B","name":"buscar_contexto","arguments":"{\"consulta\":\"preço\"}"}],"usage":{"input_tokens":850,"input_tokens_details":{"cached_tokens":0},"output_tokens":60,"output_tokens_details":{"reasoning_tokens":20},"total_tokens":910}}
3) VOLTA: POST /v1/responses {"model":"gpt-6-luna","store":false,"instructions":"(o mesmo)","tools":[(as mesmas)],"input":[{"role":"user","content":[...]}, {"type":"reasoning","id":"rs_1","encrypted_content":"..."}, {"type":"function_call","id":"fc_1","call_id":"call_A","name":"atualizar_contato","arguments":"..."}, {"type":"function_call","id":"fc_2","call_id":"call_B","name":"buscar_contexto","arguments":"..."}, {"type":"function_call_output","call_id":"call_A","output":"{\"ok\":true}"}, {"type":"function_call_output","call_id":"call_B","output":"Plano Pro: R$ 497/mês..."}]}
4) RESPOSTA FINAL: output com {"type":"message","role":"assistant","content":[{"type":"output_text","text":"Oi Ana! O plano Pro sai por..."}]}. Repetir o laço enquanto vier function_call, com um limite de voltas.
```

### Mídia de entrada

IMAGEM: na Responses, `{type:"input_image", image_url:"https://..." ou "data:image/jpeg;base64,...", detail:"auto"|"low"|"high"|"original"}` ou `file_id` (Files API, purpose "vision"). Na Chat Completions, `{type:"image_url", image_url:{url, detail}}`. Formatos: PNG, JPEG, WEBP e GIF não animado. Limites por requisição: até 512 MB e 1.500 imagens; por imagem, até 30.000 patches depois do redimensionamento (acima disso é rejeitada). Custo em tokens: modelos por patch (gpt-5.x/6) cobram patches de 32x32 px vezes um multiplicador; ex.: 1024x1024 em high no gpt-6-astra = 1.229 tokens. Para foto de WhatsApp, `detail:"low"` ou "auto" barateia. Como a mídia do WhatsApp costuma vir com URL temporária ou autenticada, o mais seguro é mandar em base64 data URL. DOCUMENTO: `input_file` (file_data base64, file_id ou file_url) na Responses aceita PDF, txt, md, json, html, doc/docx, rtf, odt, ppt/pptx, csv/tsv/xls/xlsx; na Chat Completions, só PDF. Limite de 50 MB por arquivo e por requisição. ÁUDIO (TRANSCRIÇÃO): `POST /v1/audio/transcriptions` (multipart: file, model, opcionais languages/prompt/keywords/response_format/stream). Modelo recomendado: `gpt-transcribe`, US$ 0,0045/min. `whisper-1` (US$ 0,006/min), `gpt-4o-transcribe` (US$ 0,006/min) e `gpt-4o-mini-transcribe` (US$ 0,003/min) estão descontinuados, com desligamento em 26/02/2027. Tamanho máximo: 25 MB por arquivo; duração máxima não é informada. FORMATOS da doc oficial: mp3, mp4, mpeg, mpga, m4a, wav, webm. OGG/Opus (o formato das notas de voz do WhatsApp) NÃO aparece na lista, e a referência diz que "os formatos suportados dependem do modelo". Fontes não oficiais (TanStack, Core42) listam ogg para o Whisper. Ou seja, se o OGG do WhatsApp funciona direto no gpt-transcribe ainda não está confirmado. Testar com um arquivo real antes de decidir; em Cloudflare Workers não há ffmpeg para converter. Os modelos de chat gpt-6-* não aceitam áudio. Áudio direto no chat só via `gpt-audio-1.5` na Chat Completions (`input_audio:{data, format}`); os exemplos usam só "wav", e os demais formatos não estão confirmados.

### Áudio de saída

`POST /v1/audio/speech` com {model, input, voice, instructions, response_format}. Modelos: `gpt-4o-mini-tts` (US$ 0,60/1M tokens de texto de entrada + US$ 12/1M tokens de áudio de saída), `tts-1` (US$ 15/1M caracteres) e `tts-1-hd` (US$ 30/1M caracteres). OS TRÊS ESTÃO DESCONTINUADOS, com desligamento em 06/01/2027. O substituto indicado (`gpt-realtime-2.1-mini`, áudio a US$ 10 de entrada / US$ 20 de saída por 1M tokens) só funciona pela Realtime API (WebSocket/WebRTC/SIP) e NÃO pelo /v1/audio/speech; usá-lo só como TTS não está documentado. 13 vozes: alloy, ash, ballad, coral, echo, fable, nova, onyx, sage, shimmer, verse, marin, cedar (marin e cedar são as recomendadas; tts-1 tem só 9). As vozes são otimizadas para inglês. Formatos de saída: mp3 (padrão), opus, aac, flac, wav, pcm. Se o "opus" sai em contêiner OGG, aceito como nota de voz no WhatsApp, não está confirmado. A política de uso exige avisar ao usuário final que a voz é gerada por IA. Conclusão: para a SDR mandar áudio pela OpenAI hoje, só com prazo de validade (até jan/2027); depois disso, outro caminho.

### Limites e erros

Os limites valem por organização e por projeto (não por usuário) e variam por modelo. Tiers: Free (US$ 100/mês de teto), Build (após US$ 5 em créditos; teto de US$ 500/mês), Launch (US$ 100; US$ 5.000/mês), Grow (US$ 500; US$ 200.000/mês); a subida é automática. Ex.: gpt-6-luna no Build = 5.000 req/min e 2M tokens/min; gpt-6.1-terra/sol no Build = 5.000 req/min e 1M tokens/min. Cabeçalhos de resposta: x-ratelimit-limit-requests, x-ratelimit-limit-tokens, x-ratelimit-remaining-requests, x-ratelimit-remaining-tokens, x-ratelimit-reset-requests, x-ratelimit-reset-tokens (e as variantes -project-tokens, quando o projeto tem limite próprio), Retry-After, x-request-id (gravar no log), openai-processing-ms, openai-organization, openai-version. Também dá para mandar `X-Client-Request-Id` próprio (ASCII, até 512 caracteres). Erros: corpo `{error:{message, type, code, param}}`. 400 = parâmetro inválido; 401 = chave errada, revogada ou de outro projeto, ou IP fora da allowlist; 403 = país não suportado; 429 pode ser (a) excesso de requisições: respeitar Retry-After ou backoff com jitter; (b) `slow_down`: o tráfego subiu rápido demais, mesmo dentro do limite; (c) cota/cobrança: `insufficient_quota`, `credit_balance_exhausted`, `organization_spend_limit_exceeded`, `project_spend_limit_exceeded`. Os casos de (c) NÃO se repetem: avisar o administrador na tela. 500 = erro da OpenAI; 503 `server_is_overloaded` = modelo sobrecarregado. O SDK oficial repete sozinho 2 vezes (408, 409, 429, 5xx), com timeout padrão de 10 min; num Worker convém um timeout menor.

### Custo e uso

Responses: `usage.input_tokens`, `usage.input_tokens_details.cached_tokens`, `usage.input_tokens_details.cache_write_tokens` (modelos GPT-5.6+, com `cache_write_tokens_details.ttl_30m_tokens`/`ttl_12h_tokens`), `usage.output_tokens`, `usage.output_tokens_details.reasoning_tokens`, `usage.total_tokens`. Chat Completions: `prompt_tokens`, `completion_tokens`, `total_tokens`, `prompt_tokens_details.cached_tokens`, `completion_tokens_details.reasoning_tokens`. CÁLCULO POR RODADA (Responses, somando todas as chamadas do laço de ferramentas): entrada_normal = input_tokens − cached_tokens − cache_write_tokens; custo = entrada_normal × preço_entrada + cached_tokens × preço_cache_lido + cache_write_tokens × preço_escrita_cache + output_tokens × preço_saída (os reasoning_tokens já estão dentro de output_tokens e são cobrados como saída). Prompt acima de 272k tokens: entrada ×2 e saída ×1,5 na requisição inteira; Batch/Flex custam 50%. CACHE: automático. No GPT-5.6+ o mínimo é 1.024 tokens de prefixo idêntico; o TTL é escolhido em `prompt_cache_options.ttl` "30m" (padrão) ou "12h"; a escrita custa 1,25× (30m) ou 2,5× (12h) a entrada; a leitura custa 0,1×, ou 0,05× no gpt-6.1-sol e gpt-6.1-terra. `prompt_cache_key` é opcional (separa a contabilidade por cliente). Modelos anteriores não cobram escrita, e `cached_tokens` vem em múltiplos de 128. Para aproveitar o cache: instruções + ferramentas + contexto fixo no começo e sempre iguais; histórico e mensagem nova no fim; para restringir ferramentas, usar `allowed_tools` em vez de mudar a lista. Transcrição: o `usage` vem como `{type:"duration", seconds}` ou `{type:"tokens", input_tokens, output_tokens...}`, conforme o modelo.

### Pegadinhas

- A mídia de voz do WhatsApp é OGG/Opus, e a lista oficial de formatos da transcrição (mp3, mp4, mpeg, mpga, m4a, wav, webm) não inclui ogg. Testar com áudio real; não há ffmpeg no Cloudflare Workers para converter.
- Todo o TTS da OpenAI (tts-1, tts-1-hd, gpt-4o-mini-tts) desliga em 06/01/2027, e o substituto só funciona pela Realtime API (WebSocket). Áudio de saída pela OpenAI tem prazo.
- gpt-6-astra e gpt-6.1-sol só fazem tool calling pela Responses API. O gpt-6-luna na Chat Completions só faz com reasoning effort 'none'. Usar a Responses para tudo evita esse caso.
- Com modelos de raciocínio, é obrigatório devolver os itens 'reasoning' (com encrypted_content, quando store:false) junto com os function_call_output. Se esquecer, a resposta piora ou dá erro.
- `instructions` não é herdado com previous_response_id: precisa ir em toda chamada.
- A Responses guarda as respostas por padrão (store:true). Para não deixar conversa de lead na OpenAI, usar store:false e reenviar o histórico.
- `arguments` vem como string JSON e pode não ser JSON válido: fazer parse com try/catch e devolver o erro como function_call_output.
- Com strict:true, toda propriedade precisa estar em `required` (opcional = tipo com null) e `additionalProperties:false` em todo objeto. Senão a chamada é rejeitada.
- max_output_tokens inclui o raciocínio: limite baixo dá status 'incomplete' (incomplete_details.reason 'max_output_tokens') sem texto nenhum, e mesmo assim é cobrado.
- gpt-6.1-sol e gpt-6-astra não aceitam reasoning effort 'none' (o astra devolve 400). A tela não deve oferecer 'none' para eles.
- GET /v1/models não diz se o modelo aceita ferramentas ou imagem, nem o preço: o app precisa de uma tabela própria.
- Vários modelos populares têm data de desligamento próxima (gpt-4o-mini, gpt-4.1*, gpt-5, gpt-5-mini e gpt-5-nano entre 11/12/2026 e 14/01/2027). Não colocar esses modelos como padrão e mostrar aviso quando shutdown_date não for null.
- Chave válida (200 no /v1/models) não garante crédito. Sem saldo, a falha só aparece no primeiro uso real (429 insufficient_quota), e esse erro não deve ser repetido.
- Não validar a chave pelo prefixo ou tamanho: chaves de projeto (sk-proj-...) são longas, e algumas ferramentas já quebraram por esperar o formato antigo.
- platform.openai.com/docs redireciona para developers.openai.com/api/docs: links antigos no código ou nos textos podem quebrar.

### Incertezas da pesquisa

- Não confirmado se o gpt-transcribe (ou qualquer modelo de transcrição atual) aceita o OGG/Opus do WhatsApp: a lista oficial não inclui ogg, e a referência diz que depende do modelo. Só um teste com arquivo real responde.
- Não confirmado se o formato 'opus' do /v1/audio/speech sai em contêiner OGG compatível com nota de voz do WhatsApp.
- Não confirmado se o gpt-realtime-2.1-mini pode ser usado só como TTS por um servidor em Workers (só funciona pela Realtime API).
- A doc oficial não descreve o formato e o prefixo da chave (sk-proj-, sk-svcacct-): a informação vem de fórum e terceiros.
- A doc não diz com essas palavras que GET /v1/models é grátis; a conclusão vem do fato de o endpoint não processar tokens.
- A ressalva 'na Chat Completions, ferramentas só com reasoning effort none' foi lida na página do gpt-6-luna; não confirmei se vale também para o gpt-6.1-terra.
- Não li o trecho da referência da Responses que confirma por quantos dias as respostas ficam guardadas com store:true.
- A lista de modelos na página principal tem 'View more'; pode haver outros modelos de chat atuais (ex.: gpt-5.6-terra e gpt-5.6-luna aparecem nos preços, a US$ 2/12 e US$ 0,20/1,20) que não verifiquei página por página.
- Duração máxima de áudio na transcrição: não informada (só o limite de 25 MB).
- O SDK oficial declara suporte a Cloudflare Workers e Nitro ≥ 2.6, mas não verifiquei a versão atual do pacote nem se há alguma limitação específica no runtime do Lovable Cloud; dá para usar fetch direto, sem SDK.

### Fontes

- [Models (lista de modelos)](https://developers.openai.com/api/docs/models)
- [Pricing](https://developers.openai.com/api/docs/pricing)
- [Modelo gpt-6-luna](https://developers.openai.com/api/docs/models/gpt-6-luna)
- [Modelo gpt-6.1-terra](https://developers.openai.com/api/docs/models/gpt-6.1-terra)
- [Modelo gpt-6.1-sol](https://developers.openai.com/api/docs/models/gpt-6.1-sol)
- [Modelo gpt-5.4-mini](https://developers.openai.com/api/docs/models/gpt-5.4-mini)
- [Modelo gpt-transcribe](https://developers.openai.com/api/docs/models/gpt-transcribe)
- [Modelo gpt-realtime-2.1-mini](https://developers.openai.com/api/docs/models/gpt-realtime-2.1-mini)
- [Function calling](https://developers.openai.com/api/docs/guides/function-calling)
- [Migrate to the Responses API](https://developers.openai.com/api/docs/guides/migrate-to-responses)
- [Reasoning models](https://developers.openai.com/api/docs/guides/reasoning)
- [Prompt caching](https://developers.openai.com/api/docs/guides/prompt-caching)
- [Speech to text](https://developers.openai.com/api/docs/guides/speech-to-text)
- [API reference: create transcription](https://developers.openai.com/api/reference/resources/audio/subresources/transcriptions/methods/create)
- [Text to speech](https://developers.openai.com/api/docs/guides/text-to-speech)
- [Audio in Chat Completions](https://developers.openai.com/api/docs/guides/audio-chat-completions)
- [Images and vision](https://developers.openai.com/api/docs/guides/images-vision)
- [File inputs](https://developers.openai.com/api/docs/guides/file-inputs)
- [API reference: list models](https://developers.openai.com/api/reference/resources/models/methods/list)
- [API reference: chat completions create](https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create)
- [API reference: responses create](https://developers.openai.com/api/reference/resources/responses/methods/create)
- [API reference overview (autenticação e cabeçalhos)](https://developers.openai.com/api/reference/overview)
- [Rate limits](https://developers.openai.com/api/docs/guides/rate-limits)
- [Error codes](https://developers.openai.com/api/docs/guides/error-codes)
- [Deprecations](https://developers.openai.com/api/docs/deprecations)
- [SDK oficial openai-node (README)](https://github.com/openai/openai-node)
- [TanStack AI: transcription (lista ogg para OpenAI)](https://tanstack.com/ai/latest/docs/guides/transcription) (não oficial)
- [Core42 Compass: audio (lista ogg/oga para Whisper)](https://www.core42.ai/compass/documentation/audio) (não oficial)
- [GitGuardian: detector de chave de projeto OpenAI](https://docs.gitguardian.com/secrets-detection/secrets-detection-engine/detectors/specifics/openai_project_apikey_v2) (não oficial)
- [Fórum OpenAI: tamanho da chave de projeto (48 para 156)](https://community.openai.com/t/project-api-key-length-has-it-changed-from-48-to-156/920777) (não oficial)
- [Fórum OpenAI: prefixo sk-proj](https://community.openai.com/t/how-to-create-an-api-secret-key-with-prefix-sk-only-always-creates-sk-proj-keys/1263531) (não oficial)

### Conferência

**Veredito.** Sim, a pesquisa é confiável no essencial: ids de modelo, preços, endpoints, formato de chamada de ferramentas, limites, formatos de áudio e datas de desligamento batem com a documentação oficial atual. Ela tem 4 erros pontuais. O mais importante: o gpt-6.1-terra também exige a Responses API para usar ferramentas. Faltam pontos que pesam para a SDR: o raciocínio é carregado de um turno para o outro, as permissões da chave e o que fica guardado na OpenAI.

**Corrigido pela conferência** (vale sobre o texto da pesquisa):

- **Pesquisa dizia:** gpt-6.1-terra: 'suporta_tools: sim', sem restrição de API. Nas incertezas, ficou em aberto se a restrição da Chat Completions vale para ele.
  **Correção:** A página do modelo diz literalmente: "Tool calling requires the Responses API." Ou seja, o Terra também só usa ferramentas pela Responses, como o Sol e o Astra. O guia de function calling cita só o Astra e o Sol, então as páginas oficiais divergem. Para a SDR, o seguro é tratar o Terra como 'ferramentas só pela Responses'. Na prática, dos modelos gpt-6, só o Luna faz tool calling na Chat Completions, e mesmo assim só com reasoning_effort 'none'.
  **Fonte:** https://developers.openai.com/api/docs/models/gpt-6.1-terra
- **Pesquisa dizia:** GET /v1/models com a chave: '200 = chave válida; 401 = chave errada ou revogada'.
  **Correção:** Pela doc de erros, 401 'Invalid Authentication' também acontece quando a chave 'lacks permission for the endpoint'. Na doc de permissões, listar modelos exige a permissão api.model.read ('List models'). Fazer chamadas ao modelo é outra permissão ('Model capabilities': Request). Uma chave restrita pode dar 401 no /v1/models e mesmo assim responder normalmente no /v1/responses, ou dar 200 no /v1/models e falhar na chamada real. Então 200 não prova que a chave consegue gerar resposta, e 401 não prova que a chave está errada.
  **Fonte:** https://developers.openai.com/api/docs/guides/error-codes ; https://developers.openai.com/api/docs/guides/rbac
- **Pesquisa dizia:** Transcrição: 'a referência diz que "os formatos suportados dependem do modelo"', usado como argumento de que o formato do arquivo de áudio de entrada varia por modelo.
  **Correção:** Na referência, a frase 'Supported formats depend on the model.' vem logo depois da lista de formatos de SAÍDA (json, diarized_json, verbose_json, text, srt, vtt). Ela fala do response_format, não do arquivo de entrada. A referência não traz lista de formatos de entrada. A única lista oficial é a do guia: mp3, mp4, mpeg, mpga, m4a, wav e webm, sem ogg.
  **Fonte:** https://developers.openai.com/api/reference/resources/audio/subresources/transcriptions/methods/create
- **Pesquisa dizia:** Áudio direto no chat (gpt-audio-1.5, Chat Completions, input_audio): 'os exemplos usam só "wav", e os demais formatos não estão confirmados'.
  **Correção:** A referência da Chat Completions confirma dois formatos no campo format do input_audio: 'Currently supports "wav" and "mp3".' O mp3 está confirmado; o ogg continua fora da lista.
  **Fonte:** https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create
- **Pesquisa dizia:** Pegadinha: 'gpt-4o-mini, gpt-4.1*, gpt-5, gpt-5-mini e gpt-5-nano [desligam] entre 11/12/2026 e 14/01/2027'.
  **Correção:** O gpt-4.1-nano (e o snapshot gpt-4o-2024-05-13) já foi desligado em 23/10/2026. As outras datas conferem: gpt-5, gpt-5-mini e gpt-5-nano em 11/12/2026; gpt-4o, gpt-4o-mini, gpt-4.1 e gpt-4.1-mini em 14/01/2027, todos com o gpt-6-luna como substituto indicado. Faltou também avisar que o gpt-5.4-nano e o gpt-5.1 estão descontinuados, com desligamento em 01/04/2027.
  **Fonte:** https://developers.openai.com/api/docs/deprecations

**Não confirmado:**

- TTL de 12h do cache: o guia de prompt caching e a página de preços mostram '30m' (padrão) ou '12h' em prompt_cache_options.ttl. Já a referência da Responses diz 'Defaults to 30m, which is currently the only supported value.' As duas fontes oficiais se contradizem. Até testar, não conte com o 12h (https://developers.openai.com/api/reference/resources/responses/methods/create x https://developers.openai.com/api/docs/guides/prompt-caching).
- Se o gpt-transcribe aceita o OGG/Opus do WhatsApp: continua não confirmado. Nem o guia nem a página do modelo citam ogg ou opus.
- Fontes não oficiais que listariam ogg: a página da TanStack citada devolve 404 hoje (https://tanstack.com/ai/latest/docs/guides/transcription). A da Core42 lista flac, oga e ogg, mas descreve a plataforma Compass da própria Core42, não a API da OpenAI. As duas não sustentam que o ogg funciona na OpenAI.
- Parâmetros opcionais da transcrição: o guia confirma languages (que substitui language; não mandar os dois), prompt, keywords e stream para o gpt-transcribe. NÃO confirma response_format nem timestamp_granularities para ele: timestamp_granularities é 'only supported for whisper-1'.
- Devolver os itens 'reasoning' ser 'obrigatório': o guia de function calling diz 'must be passed back'; o guia de reasoning diz 'highly recommend'. O tom diverge entre as páginas. Tratar como obrigatório continua sendo o seguro.
- Se o formato 'opus' do /v1/audio/speech sai em contêiner OGG, aceito como nota de voz no WhatsApp: a doc não diz.
- Usar o gpt-realtime-2.1-mini só como voz (TTS) a partir de um Worker: a doc só diz que ele 'isn't a supported model for /v1/audio/speech'.
- Formato e prefixo da chave: continua sem doc oficial (sk-proj-, sk-svcacct-, sk-None- e sk-admin- vêm só de fórum e terceiros).
- Se o GET /v1/models é gratuito: a referência não fala em custo.
- Reasoning effort padrão do gpt-6-astra: nem a página do modelo nem o guia de reasoning dizem qual é. Que o Astra recusa 'none' com HTTP 400 está confirmado no guia de reasoning.
- detail 'original' em imagem: o guia lista suporte no gpt-6-astra e nas famílias gpt-5.6, gpt-5.5 e gpt-5.4, sem citar o gpt-6-luna, o gpt-6.1-terra nem o gpt-6.1-sol.
- gpt-6-sol: aparece na página de preços (US$ 2 de entrada, US$ 0,20 de cache lido, US$ 10 de saída) e como substituto na página de descontinuações, mas não na lista principal de modelos. Não confirmei se é um modelo atual para uso geral.
- Duração máxima de áudio na transcrição: a doc não informa; só o limite de 25 MB.

**Lacunas que importam para o desenho:**

- Raciocínio levado de um turno para o outro (reasoning.context): os valores são auto, current_turn e all_turns. A família gpt-5.6 usa all_turns por padrão, e o gpt-6.1-sol também aceita. Com store:false, a doc manda 'preserve every output item ... and replay the complete history', ou seja, guardar no banco os itens de raciocínio criptografados de TODAS as rodadas, não só dentro do laço de ferramentas. Esses itens 'are only reusable within the same model family': quando o administrador trocar de modelo ou de motor, o app precisa descartá-los (https://developers.openai.com/api/docs/guides/reasoning).
- Campo 'phase' nas mensagens do assistente (commentary ou final_answer): a referência da Responses diz 'preserve and resend phase on all assistant messages — dropping it can degrade performance'. A pesquisa não cita esse campo, e o histórico salvo no banco precisa guardá-lo.
- Permissões da chave: a tela de validação deveria testar a permissão que a SDR realmente usa, de preferência uma chamada mínima à Responses, que tem custo, ou então explicar ao administrador que a chave precisa de 'Model capabilities: Request' e 'List models: Read'. Fóruns (não oficial) relatam o erro 'Missing scopes: model.request' em chaves restritas.
- Erros de cobrança: faltou o código 429 organization_usage_limit_exceeded, que aparece quando a organização bate o teto mensal do seu nível de uso (por exemplo, US$ 100 no Free e US$ 500 no Build). Também faltou dizer que insufficient_quota aparece como error.type, enquanto o error.code detalha a causa (credit_balance_exhausted e outros). A tela deve olhar os dois campos (https://developers.openai.com/api/docs/guides/error-codes).
- Dados guardados na OpenAI: com store:true, a Responses guarda o estado por 30 dias. Mesmo com store:false, os logs de monitoramento de abuso ficam até 30 dias, o cache de prompt até 24h e requisições em background ~10 min. Não existe região de dados no Brasil nem na América do Sul. A doc diz que dados da API não são usados para treino por padrão. Isso importa para a LGPD e para o aviso ao cliente (https://developers.openai.com/api/docs/guides/your-data).
- Se a SDR usar a Chat Completions como alternativa: 'Chat completions are stored by default for new accounts', então lá também é preciso mandar store:false (https://developers.openai.com/api/docs/guides/migrate-to-responses).
- Tabela própria de modelos: faltaram o gpt-5.6-luna (US$ 0,20 / US$ 1,20, mais barato que o gpt-5.4-mini, com all_turns por padrão), o gpt-5.6-terra (US$ 2 / US$ 12) e o gpt-6-sol. Também faltaram o gpt-5.4-nano e o gpt-5.1, que estão descontinuados (desligam em 01/04/2027) e não devem entrar como opção.
- max_output_tokens: o guia de reasoning recomenda 'reserving at least 25,000 tokens for reasoning and outputs' no começo dos testes. Um limite baixo dá status incomplete, sem texto, e é cobrado mesmo assim.
- Chave colada que não serve: checar só se começa com 'sk-' aceita chaves de administrador (sk-admin-, segundo fontes não oficiais), que não servem para chamar modelo. A doc também cita 'short-lived access tokens' como credencial Bearer, que expiram e não servem para ficar salvos. Saldo e custo só saem pela API de custos (/v1/organization/costs), que segundo terceiros exige chave de administrador. Com chave de projeto, o app não tem como ver o saldo antes de usar.
- Revogação: a revogação da chave vale em segundos, mas 'most updates that affect authentication results of an API key propagate within 15 minutes', por exemplo mudança de permissão (https://developers.openai.com/api/reference/overview).
- Cloudflare Workers: não conferi os limites de tempo e de CPU do Worker do Lovable Cloud numa chamada longa de raciocínio, nem a combinação com background:true (com store:false, o resultado fica disponível só por ~10 min). O SDK espera 10 min por padrão: definir um timeout menor e desligar as repetições automáticas do SDK se o app fizer as suas ('disable SDK retries or count them', guia de rate limits).

---

## 3. OpenRouter

### Resumo

Dá para usar a OpenRouter como motor, e é o caminho mais simples dos três. Uma chave só acessa centenas de modelos (Anthropic, OpenAI, Google etc.) pelo POST /api/v1/chat/completions, no mesmo formato da OpenAI. As tools seguem o padrão da OpenAI e o custo em dólar já vem na resposta (usage.cost). A chave pode ser validada com GET /api/v1/key, que devolve limite, uso e saldo. O ponto fraco é o áudio do WhatsApp (OGG/Opus): a doc lista "ogg" descrevendo-o como "OGG Vorbis" e cada modelo aceita formatos diferentes. Por isso, o caminho mais seguro é transcrever antes, pelo endpoint de transcrição, e mandar só texto ao modelo que conversa.

### Autenticação e validação da chave

Cabeçalho `Authorization: Bearer <chave>`, mais `Content-Type: application/json`. O exemplo oficial mostra a chave no formato `sk-or-v1-...` (o campo label aparece como "sk-or-v1-au7...890"). Cabeçalhos opcionais: `HTTP-Referer` (URL do app, para aparecer no ranking do openrouter.ai), `X-OpenRouter-Title` (nome do app; a doc diz que o antigo `X-Title` continua aceito) e `X-OpenRouter-Categories`.

Como validar a chave sem gastar: `GET https://openrouter.ai/api/v1/key`, com a mesma chave Bearer, sem corpo. A resposta 200 vem em `data` com os campos `label`, `limit` (teto em US$ ou null), `limit_remaining` (US$ restantes ou null se não há teto), `limit_reset` (ex.: monthly), `usage`, `usage_daily`, `usage_weekly` e `usage_monthly` (créditos usados, em US$), `byok_usage*`, `is_free_tier`, `is_management_key`, `include_byok_in_limit`, `expires_at`, `budgets`, `effective_budget` (o orçamento que bloqueia primeiro, com `remaining_usd`), `allowed_data_regions`, `free_model_daily_requests` {used, limit, remaining} e `rate_limit` (depreciado, pode ignorar). Chave inválida ou ausente devolve 401 ("Missing Authentication header"). A doc NÃO diz explicitamente que a chamada é gratuita, mas ela não gera texto e não tem campo de custo.

Para o saldo total da conta existe `GET /api/v1/credits` (`total_credits` e `total_usage`), mas ele exige uma "management key". Com a chave comum, devolve 403. Na tela, portanto, use /key (limit_remaining ou effective_budget.remaining_usd), e não /credits.

No nosso caso, a chave colada na tela fica no banco, nunca no código, e só o servidor a lê. Nunca mande essa chave para o navegador do lead nem para o front depois de salva: mostre só os 4 primeiros caracteres seguidos de ***.

### Listar modelos

`GET https://openrouter.ai/api/v1/models`. A referência da API define autenticação Bearer em toda a especificação, então trate a chave como obrigatória.

Filtros de query úteis: `supported_parameters=tools` (só modelos que aceitam tools), `input_modalities=image,audio` (valores: text, image, audio, file), `output_modalities` (padrão `text`; aceita audio, speech, transcription, all...), `q` (busca por nome), `sort` (ex.: pricing-low-to-high, newest, agentic-high-to-low), `zdr=true`, `model_authors`, `max_price` (US$/M de entrada), `context`, `min_tool_success_rate`, `limit` (padrão 500, máximo 1000) e `offset`. A resposta vem como `{ data: Model[], total_count, links.next }`.

Campos de cada modelo:
- `id` (o que vai no campo model), `canonical_slug`, `name`, `created`, `description`, `context_length`, `expiration_date`, `knowledge_cutoff`.
- `architecture`: { `input_modalities`, `output_modalities`, `tokenizer`, `instruct_type`, `modality` }.
- `pricing`: `prompt` e `completion` como STRINGS em US$ POR TOKEN (multiplique por 1.000.000 para mostrar US$/M), mais os opcionais `request`, `image`, `audio`, `audio_output`, `input_cache_read`, `input_cache_write`, `input_cache_write_1h`, `input_audio_cache`, `internal_reasoning`, `web_search`, `discount` e `overrides`. O valor "0" significa grátis.
- `top_provider`: { `context_length`, `max_completion_tokens`, `is_moderated` }.
- `per_request_limits`, `supported_parameters` (array, ex.: tools, tool_choice, reasoning, response_format), `default_parameters`, `supported_voices`, `reasoning` { `mandatory`, `default_effort`, `supported_efforts` } e `links.details`.

Como saber o que o modelo aceita:
- tools: `supported_parameters` inclui "tools" (e "tool_choice").
- imagem: `architecture.input_modalities` inclui "image".
- áudio: `architecture.input_modalities` inclui "audio".

Detalhe por provedor: `GET /api/v1/models/{author}/{slug}/endpoints` devolve cada provedor com `supported_parameters`, `supports_tool_choice` (quais valores foram testados: auto/function/none/required), `pricing`, `context_length`, `max_completion_tokens`, `quantization`, uptime e latência. O exemplo de erro 403 dessa página diz "Only management keys...", então ele pode exigir management key (não confirmado).

Na tela: filtre com `supported_parameters=tools` e mostre ícones de imagem e áudio a partir de input_modalities.

### Modelos sugeridos

| Modelo | Perfil | Preço por 1M tokens | Contexto | Tools | Observação |
|---|---|---|---|---|---|
| `openai/gpt-6-luna` | barato e rápido | US$ 0,10 entrada / US$ 0,50 saída (página de provedores da OpenRouter, provedor OpenAI) | 1,1M tokens | não confirmado na página (conferir supported_parameters no /models) | Descrição oficial: modelo rápido e econômico da série GPT-6, feito para chat de alto volume e tarefas agênticas leves. Lançado em 22/09/2026. As modalidades de entrada não apareceram na página. |
| `anthropic/claude-haiku-5.5` | barato e rápido | US$ 0,10 entrada / US$ 0,50 saída (página de provedores, provedor Anthropic); a rota UE mostrou US$ 0,11 / 0,55 | 1,0M tokens | sim (tools e tool_choice listados na página do modelo) | Entrada de texto e imagem, sem áudio. O preço lido parece baixo para um Haiku: confirmar no /models antes de mostrar na tela. |
| `google/gemini-3.8-flash` | equilibrado | US$ 0,75 entrada / US$ 3,75 saída (página de provedores, provedor Google, com selo '50% off') | 1,0M tokens | sim (tools e tool_choice listados na página do modelo) | Candidato natural para receber áudio direto, mas a página não confirmou input_modalities nem preço de áudio. O desconto de 50% pode ser temporário. |
| `anthropic/claude-sonnet-5.5` | mais capaz | US$ 2 entrada / US$ 10 saída (página de provedores, provedor Anthropic); a rota UE (Vertex) mostrou US$ 2,20 / 11 | 1,0M tokens | sim (tools e tool_choice listados na página do modelo) | Bom para seguir instruções e usar tools em conversa de vendas. Não aceita áudio. Permite prompt caching com cache_control. |

### Chamada básica

`POST https://openrouter.ai/api/v1/chat/completions`. Corpo no formato da OpenAI: `model` (ex.: "anthropic/claude-sonnet-5.5"), `messages` [{role: system|user|assistant|tool, content}], `tools`, `tool_choice`, `parallel_tool_calls`, `max_tokens`, `temperature`, `stream`, `response_format`, `user` (id estável do lead, usado contra abuso) e `session_id` (mantém o mesmo provedor para aproveitar o cache).

Campos que só existem na OpenRouter: `models` (lista de fallback), `route`, `provider` (preferências de roteamento), `plugins` e `debug`.

O que muda em relação à OpenAI:
1. Parâmetro que o modelo não suporta é IGNORADO, sem erro (ex.: logit_bias fora da OpenAI).
2. `finish_reason` vem normalizado (tool_calls, stop, length, content_filter, error), e o valor original do provedor fica em `native_finish_reason`.
3. `usage` vem sempre, com `cost` em US$. No streaming, chega no último chunk antes do [DONE].
4. Pode haver fallback automático para outro provedor do mesmo modelo em erro 5xx ou rate limit.
5. No streaming chegam comentários SSE que devem ser ignorados.
6. Pode vir status 200 com um campo `error` no corpo: sempre confira o corpo.
7. O campo `name` das mensagens vira o prefixo "{name}: " no texto para modelos que não são da OpenAI.

Corpo recomendado para a SDR: `provider: { require_parameters: true, data_collection: "deny" }`, mais `user` e `session_id` com o id da conversa.

### Tool calling

Declaração: `tools: [{ type: "function", function: { name, description, parameters: <JSON Schema> } }]`.

`tool_choice`:
- "auto" (padrão): o modelo decide.
- "none": desliga as tools.
- `{type:"function", function:{name:"..."}}`: força uma tool específica.
- "required" aparece como valor testado no campo `supports_tool_choice` dos endpoints, mas a página de tool calling não o documenta.

`parallel_tool_calls`: o padrão é true na maioria dos modelos. Com false, o modelo pede uma tool por vez. Para a SDR, false é mais previsível: por exemplo, mover a etapa e depois passar para humano, em sequência.

A resposta vem com `finish_reason: "tool_calls"` e `message.tool_calls: [{ id, type:"function", function:{ name, arguments } }]`. O `arguments` é uma STRING JSON: faça o parse e valide antes de executar.

Para devolver o resultado, reenvie todo o histórico com:
1. a mensagem assistant original (com os tool_calls);
2. uma mensagem `{ role:"tool", tool_call_id: <id>, content: <string com o resultado> }` para cada chamada;
3. o mesmo `tools` de novo. A doc é literal: "The `tools` parameter must be included in every request".

Como garantir que o roteamento use só provedores que aceitam tools:
- Mesmo com `require_parameters: false`, a doc diz que `tools` funciona como preferência: se alguns provedores do modelo aceitam tools, a requisição vai para eles. Mas, se NENHUM aceitar, ela segue e as tools são IGNORADAS em silêncio.
- Com `provider.require_parameters: true`, provedores que não aceitam todos os parâmetros enviados ficam de fora. Se nenhum servir, o erro é 503, "no provider available", e não uma resposta sem tools.
- Além disso, mostre na tela só modelos com "tools" em `supported_parameters` (`/api/v1/models?supported_parameters=tools`).

strict: a página de tool calling da OpenRouter NÃO menciona `strict`. Como parâmetro não suportado é ignorado, não dá para contar com ele: valide os argumentos no servidor.

### Exemplo de ida e volta

```
1) Pedido:
{"model":"anthropic/claude-sonnet-5.5","provider":{"require_parameters":true},"parallel_tool_calls":false,"messages":[{"role":"system","content":"Você é a SDR..."},{"role":"user","content":"Oi, quero saber o preço. Meu nome é Ana, sou da Acme"}],"tools":[{"type":"function","function":{"name":"atualizar_contato","description":"Atualiza dados do lead","parameters":{"type":"object","properties":{"nome":{"type":"string"},"empresa":{"type":"string"}},"required":[]}}},{"type":"function","function":{"name":"buscar_contexto","description":"Busca na base de conhecimento","parameters":{"type":"object","properties":{"consulta":{"type":"string"}},"required":["consulta"]}}}],"tool_choice":"auto"}

2) Resposta:
{"id":"gen-...","model":"anthropic/claude-sonnet-5.5","choices":[{"finish_reason":"tool_calls","native_finish_reason":"tool_use","message":{"role":"assistant","content":null,"tool_calls":[{"id":"call_abc123","type":"function","function":{"name":"atualizar_contato","arguments":"{\"nome\":\"Ana\",\"empresa\":\"Acme\"}"}}]}}],"usage":{"prompt_tokens":812,"completion_tokens":41,"cost":0.0020,"prompt_tokens_details":{"cached_tokens":0}}}

3) Devolução do resultado (reenvia o histórico mais o mesmo tools):
{"model":"anthropic/claude-sonnet-5.5","provider":{"require_parameters":true},"messages":[{"role":"system","content":"..."},{"role":"user","content":"Oi, quero saber o preço..."},{"role":"assistant","content":null,"tool_calls":[{"id":"call_abc123","type":"function","function":{"name":"atualizar_contato","arguments":"{\"nome\":\"Ana\",\"empresa\":\"Acme\"}"}}]},{"role":"tool","tool_call_id":"call_abc123","content":"{\"ok\":true}"}],"tools":[ /* mesmo array */ ]}

A resposta seguinte pode trazer outra tool_call (ex.: buscar_contexto) ou o texto final com finish_reason "stop". O formato segue o exemplo oficial da doc de tool calling. Os valores de native_finish_reason e de custo acima são ilustrativos.
```

### Mídia de entrada

IMAGEM: mande no `content` em partes, `{type:"image_url", image_url:{url: "https://..." ou "data:image/jpeg;base64,..."}}`. Tipos aceitos: image/png, image/jpeg, image/webp e image/gif. Várias imagens vão em partes separadas, e a doc recomenda o texto antes das imagens. O limite de quantidade e de tamanho "varia por provedor e modelo" (não há número publicado). Para mídia do WhatsApp, que costuma ser privada ou de URL temporária, use base64. Confira se o modelo tem "image" em architecture.input_modalities: os Claude aceitam imagem.

ÁUDIO DIRETO NO CHAT: a parte do content é do tipo `input_audio`, com o áudio em base64 e o formato declarado (no endpoint de transcrição os campos são `input_audio.data` e `input_audio.format`). A página de áudio NÃO mostrou o exemplo de código para o chat. URL direta "is not supported" para áudio no chat. Formatos listados: wav, mp3, aiff, aac, ogg (descrito como "OGG Vorbis audio"), flac, m4a, pcm16 e pcm24, e "Not all models support all formats". Opus não aparece como formato de entrada. O áudio do WhatsApp é OGG com codec Opus, então pode funcionar declarado como "ogg", mas isso não está confirmado. Só modelos com "audio" em input_modalities aceitam: os Claude não aceitam; Gemini é candidato, mas não foi confirmado na página.

TRANSCRIÇÃO (recomendado): `POST https://openrouter.ai/api/v1/audio/transcriptions`, em JSON `{ model, input_audio:{ data:<base64 sem prefixo data:>, format }, language?, temperature?, response_format?, timestamp_granularities?, provider? }` ou em multipart no estilo da OpenAI.
- Formatos: wav, mp3, flac, m4a, ogg, webm e aac (variam por provedor).
- Modelos citados: openai/whisper-1, openai/whisper-large-v3, openai/gpt-4o-transcribe, microsoft/mai-transcribe-1.5 e microsoft/mai-transcribe-2. Também dá para listar com `/api/v1/models?output_modalities=transcription`.
- Limites: multipart até 25 MB, e o provedor tem timeout de 60 s por requisição.
- O custo vem em usage.cost (por segundo ou por token, conforme o modelo).

Fluxo sugerido: áudio do lote → transcrição (format "ogg") → o texto entra na rodada junto com as outras mensagens. Assim qualquer modelo que conversa serve, inclusive Claude. Se um modelo de transcrição recusar ogg/opus, converter para mp3 ou wav. Em Cloudflare Workers não há ffmpeg nativo, então a conversão seria um ponto de engenharia.

### Áudio de saída

Pelo chat completions: `modalities: ["text","audio"]` mais `audio: { voice, format }`, com `stream: true` OBRIGATÓRIO ("Audio output requires streaming"). Os pedaços chegam em `delta.audio.data` (base64) e `delta.audio.transcript`. Vozes citadas: alloy, echo, fable, onyx, nova e shimmer; formatos: wav, mp3, flac, opus e pcm16. Ambos variam por modelo, e só modelos com "audio" em output_modalities fazem isso (ex.: openai/gpt-audio, openai/gpt-audio-mini estão na lista da OpenAI). Para enviar como nota de voz no WhatsApp é preciso OGG com Opus. Não está confirmado se o "opus" da OpenRouter já vem dentro de um container OGG. Existe uma modalidade de saída "speech" (TTS) no filtro do /models, mas não li a página do endpoint de TTS: endpoint e preço não confirmados. Para a primeira versão, sugiro resposta só em texto.

### Limites e erros

Erros HTTP (o corpo vem como `{ error: { code, message, metadata? } }`):
- 400: parâmetro inválido ou CORS.
- 401: chave inválida ou desativada.
- 402: "insufficient credits", na conta ou no limite da chave.
- 403: guardrail ou moderação; metadata traz reasons, flagged_input, provider_name e model_slug.
- 408: timeout.
- 429: rate limit. Faça retry com backoff exponencial e respeite `Retry-After`.
- 502: modelo fora do ar ou resposta inválida; metadata traz error_type e provider_code.
- 503: nenhum provedor atende os requisitos. Acontece, por exemplo, com require_parameters ou zdr sem provedor compatível.

Erro no meio do stream: chega como evento SSE com `error` e `finish_reason:"error"`, com o status ainda 200. Também sem stream pode vir 200 só com `error`, sem choices.

Rate limits:
- Modelos `:free`: 20 por minuto, e 50 por dia (1.000 por dia depois de comprar pelo menos US$ 10). Tentativas que falham também contam.
- Modelos pagos: a página de preços diz que o plano não impõe limite; valem os limites do provedor, e só a proteção DDoS pode devolver 429.
- Saldo negativo bloqueia até os modelos grátis.

Fallback: `models: ["a","b"]` tenta o próximo modelo em qualquer erro (contexto grande demais, moderação, rate limit, queda). Cobra pelo modelo que respondeu, informado em `model` na resposta. A doc não define limite de itens nem fala da interação com tools: se usar, todos os modelos da lista devem aceitar tools.

Roteamento de provedor: `provider` aceita `order`, `allow_fallbacks` (padrão true), `require_parameters` (padrão false), `data_collection` (allow|deny), `zdr`, `only`, `ignore`, `quantizations`, `sort` (price|throughput|latency), `preferred_min_throughput`, `preferred_max_latency` e `max_price`.

### Custo e uso

Automático: `usage: {include:true}` e `stream_options.include_usage` estão depreciados e não fazem nada.

Campos do `usage`:
- `prompt_tokens`, `completion_tokens`, `total_tokens`, contados pelo tokenizador nativo do modelo.
- `prompt_tokens_details`: { `cached_tokens`, `cache_write_tokens`, `audio_tokens`, `video_tokens` }.
- `completion_tokens_details`: { `reasoning_tokens`, `audio_tokens`, `image_tokens` }.
- `cost`: o total cobrado em créditos, em US$.
- `is_byok`.
- `cost_details`: { `upstream_inference_cost`, que só tem valor em BYOK (fora disso, 0 ou null), `upstream_inference_prompt_cost`, `upstream_inference_completions_cost`, `server_tool_cost` }.

Custo por rodada = soma do `usage.cost` de cada chamada da rodada. Cada ida e volta de tool é uma chamada nova, e o transcritor também tem o seu usage.cost. Guarde também o `id` (gen-...) para consulta posterior em `/api/v1/generation`.

Cache de prompt:
- OpenAI: automático a partir de 1.024 tokens. Leitura a 0,25x–0,5x; escrita grátis antes do GPT-5.6 e 1,25x a partir dele.
- Anthropic: `cache_control` no nível de cima (modo automático, recomendado para conversa longa) ou em até 4 blocos. TTL de 5 min (escrita 1,25x) ou `"ttl":"1h"` (escrita 2x); leitura 0,1x; mínimo de 512 a 4.096 tokens, conforme o modelo.
- Gemini: cache implícito; leitura 0,25x.
- O sticky routing mantém o mesmo provedor por 10 minutos (envie `session_id` ou o cabeçalho `x-session-id`). Ele é desligado se você usar `provider.order`.

Taxa da OpenRouter: sem markup no preço do modelo ("no markup on inference pricing"). A taxa de 5,5% (plano Standard) ou 8% (Business) é cobrada na COMPRA de créditos. Os créditos podem expirar 1 ano após a compra.

BYOK (chave própria do provedor, configurada no painel em openrouter.ai/integrations ou pela API de gerenciamento /api/v1/byok): os primeiros US$ 25.000/mês a preço de lista não pagam taxa. Acima disso, a taxa é 5% do que custaria na OpenRouter, descontada dos créditos. Por padrão o BYOK tem prioridade, e se falhar a requisição cai na capacidade compartilhada, que gasta crédito.

### Pegadinhas

- `pricing` no /models vem como STRING em US$ POR TOKEN: converta para número e multiplique por 1.000.000 para mostrar US$/M.
- Parâmetro não suportado é ignorado em silêncio. Sem `provider.require_parameters: true`, um modelo ou provedor sem tools pode responder em texto e simplesmente não chamar a tool. Use require_parameters e filtre a lista de modelos por supported_parameters=tools.
- `tools` precisa ir em TODA requisição, inclusive na que devolve o resultado da tool.
- `function.arguments` vem como string JSON: pode vir malformado ou com campos inventados. `strict` não está documentado na OpenRouter, então valide no servidor.
- Status 200 não garante sucesso: confira se veio `error` no corpo, inclusive no streaming (finish_reason 'error').
- Áudio do WhatsApp é OGG/Opus, e a doc fala em 'ogg (OGG Vorbis)'. Cada modelo aceita formatos diferentes e Claude não aceita áudio: transcreva antes e tenha plano B de conversão. No Cloudflare Workers não há ffmpeg.
- Áudio no chat não aceita URL, só base64. Na transcrição, base64 grande (mais de 25 MB) é recusado pela maioria dos provedores, e o timeout é de 60 s.
- GET /api/v1/credits exige management key: com a chave comum dá 403. Use GET /api/v1/key para validar e mostrar o saldo.
- Fallback com `models[]` cobra pelo modelo que respondeu e pode trocar de família (comportamento e preço diferentes). Mostre na conversa qual modelo respondeu (campo `model`).
- `provider.zdr` só ACRESCENTA restrição (OR com a conta). Com ZDR, os endpoints Anthropic e OpenAI de primeira parte saem e sobram Bedrock, Vertex e Azure, o que pode dar 503 para alguns modelos.
- `provider.order` desliga o sticky routing e piora o cache de prompt.
- Aliases como `~anthropic/claude-sonnet-latest` mudam de modelo sozinhos: para a SDR, prefira salvar o id fixo.
- No streaming, o usage vem no último chunk, que tem `choices` com delta vazio, diferente da OpenAI. Ignore os comentários SSE.
- Créditos podem expirar 1 ano após a compra, e saldo negativo bloqueia até os modelos grátis.
- Como o administrador cola a chave na tela: ela deve ficar só no servidor ou banco, protegida por RLS, nunca no bundle do front nem no código, porque o projeto será remixado.

### Incertezas da pesquisa

- Se um áudio OGG com Opus do WhatsApp é aceito como `format: "ogg"`: a doc lista ogg como 'OGG Vorbis' e diz que varia por modelo. Não confirmado: precisa de teste real com um modelo de transcrição.
- O exemplo de código exato de `input_audio` no chat completions não apareceu na página de áudio. Os campos `data` e `format` vêm da página de transcrição.
- Se GET /api/v1/key é gratuito: a doc não diz, mas a chamada não gera tokens.
- Se GET /api/v1/models exige chave: a referência mostra Bearer na especificação toda, os exemplos do guia não enviam chave. Não confirmado.
- Se GET /api/v1/models/{author}/{slug}/endpoints exige management key (o exemplo de 403 sugere que sim). Não confirmado.
- Suporte a `strict` nas tools: não documentado na OpenRouter.
- Interação de `models[]` (fallback) com tools e require_parameters: não documentada.
- Preços e contexto dos modelos sugeridos foram lidos das páginas /providers por um resumo automático. O Haiku 5.5 a US$ 0,10/0,50 parece baixo, e o Gemini 3.8 Flash tinha selo '50% off' (talvez temporário). Confirmar no /models antes de exibir.
- O suporte a tools do openai/gpt-6-luna e as input_modalities (imagem/áudio) do Gemini 3.8 Flash e do GPT-6 Luna não foram confirmados nas páginas.
- Endpoint e preço do TTS (saída 'speech') não verificados, nem se a saída 'opus' vem em container OGG, compatível com nota de voz do WhatsApp.
- Limite máximo de imagens e de tamanho de imagem por requisição: 'varia por provedor e modelo', sem número publicado.
- Valor mínimo de compra de créditos: não informado nas páginas lidas.

### Fontes

- [OpenRouter API Reference - Overview (chat completions, cabeçalhos, resposta)](https://openrouter.ai/docs/api/reference/overview)
- [OpenRouter - Tool Calling](https://openrouter.ai/docs/guides/features/tool-calling)
- [OpenRouter - Provider Selection (provider, require_parameters, data_collection, zdr)](https://openrouter.ai/docs/guides/routing/provider-selection)
- [OpenRouter - Model Fallbacks](https://openrouter.ai/docs/guides/routing/model-fallbacks)
- [OpenRouter - Models overview](https://openrouter.ai/docs/guides/overview/models)
- [API Reference - List all models and their properties](https://openrouter.ai/docs/api/api-reference/models/list-all-models-and-their-properties)
- [API Reference - List all endpoints for a model](https://openrouter.ai/docs/api/api-reference/endpoints/list-all-endpoints-for-a-model)
- [API Reference - Get current API key](https://openrouter.ai/docs/api/api-reference/api-keys/get-current-api-key)
- [API Reference - Get remaining credits](https://openrouter.ai/docs/api/api-reference/credits/get-remaining-credits)
- [OpenRouter - Limits (402, 429, free tier)](https://openrouter.ai/docs/api/reference/limits)
- [OpenRouter - Errors and debugging](https://openrouter.ai/docs/api/reference/errors-and-debugging)
- [OpenRouter - Audio (entrada e saída)](https://openrouter.ai/docs/guides/overview/multimodal/audio)
- [OpenRouter - Speech-to-text (transcrição)](https://openrouter.ai/docs/guides/overview/multimodal/stt.md)
- [OpenRouter - Image understanding](https://openrouter.ai/docs/guides/overview/multimodal/image-understanding)
- [OpenRouter - Usage accounting](https://openrouter.ai/docs/guides/guides/usage-accounting)
- [OpenRouter - Prompt caching](https://openrouter.ai/docs/guides/best-practices/prompt-caching)
- [OpenRouter - Zero Data Retention](https://openrouter.ai/docs/guides/features/zdr)
- [OpenRouter - BYOK](https://openrouter.ai/docs/guides/overview/auth/byok)
- [OpenRouter - FAQ](https://openrouter.ai/docs/faq)
- [OpenRouter - Pricing (taxa 5,5%/8%, planos, rate limits)](https://openrouter.ai/pricing)
- [OpenRouter - lista de modelos Anthropic](https://openrouter.ai/anthropic)
- [OpenRouter - lista de modelos OpenAI](https://openrouter.ai/openai)
- [OpenRouter - lista de modelos Google](https://openrouter.ai/google)
- [OpenRouter - Claude Haiku 5.5 (provedores e preço)](https://openrouter.ai/anthropic/claude-haiku-5.5/providers)
- [OpenRouter - Claude Sonnet 5.5 (provedores e preço)](https://openrouter.ai/anthropic/claude-sonnet-5.5/providers)
- [OpenRouter - Gemini 3.8 Flash (provedores e preço)](https://openrouter.ai/google/gemini-3.8-flash/providers)
- [OpenRouter - GPT-6 Luna (provedores e preço)](https://openrouter.ai/openai/gpt-6-luna/providers)
- [WhatsApp Business Platform - Audio messages (OGG/Opus)](https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/audio-messages)

### Conferência

**Veredito.** A pesquisa é confiável no geral. Endpoints, campos de /key e /credits, formato das tools, erros, limites, taxas e os preços e contextos dos 4 modelos conferem com a documentação atual. Há duas falhas que importam para o modelo sugerido como "mais capaz" (claude-sonnet-5.5). Ele raciocina sempre, então a volta da tool precisa reenviar o raciocínio (reasoning_details), o que o exemplo omite. E ele não aceita forçar uma tool específica.

**Corrigido pela conferência** (vale sobre o texto da pesquisa):

- **Pesquisa dizia:** tool_choice com {type:"function", function:{name}} força uma tool específica (apresentado como opção geral, junto com claude-sonnet-5.5 como modelo 'mais capaz').
  **Correção:** A OpenRouter documenta o objeto function de forma genérica, mas a documentação da Anthropic diz que o raciocínio adaptativo aceita uso forçado de tool "except on Claude Opus 5.5, Claude Sonnet 5.5, Claude Fable 5.1, and Claude Mythos 5.1". Com claude-sonnet-5.5, então, não dá para forçar tool (nem 'required'/any). Use só auto/none e garanta a ação no servidor. No Haiku 5.5 o uso forçado é aceito, mas a resposta vem sem bloco de raciocínio.
  **Fonte:** https://platform.claude.com/docs/en/build-with-claude/thinking (seção 'Thinking with tool use', item 'Tool choice limitation')
- **Pesquisa dizia:** Para devolver o resultado da tool, basta reenviar o histórico com a mensagem assistant original (com os tool_calls), as mensagens role:tool e o mesmo tools ('o formato segue o exemplo oficial').
  **Correção:** A afirmação está incompleta para modelos que raciocinam, e o claude-sonnet-5.5 é um deles ('Thinking is always on', segundo a própria página do modelo na OpenRouter). A OpenRouter diz que isso 'necessitates preserving reasoning blocks during tool use', devolvendo message.reasoning_details na mensagem assistant, sem reordenar nem alterar. A Anthropic é explícita: 'when you return tool results, you must pass the thinking blocks from the assistant message back to the API, complete and unmodified'. O exemplo de ida e volta precisa incluir reasoning_details na mensagem assistant que tem os tool_calls. Fontes não oficiais (fórum do Google, issues do Vercel AI SDK) relatam erro 400 'Thought signature is not valid' no Gemini 3 quando isso falta.
  **Fonte:** https://openrouter.ai/docs/guides/best-practices/reasoning-tokens ; https://platform.claude.com/docs/en/build-with-claude/thinking ; https://openrouter.ai/anthropic/claude-sonnet-5.5/providers

**Não confirmado:**

- Se require_parameters:true sem provedor compatível devolve exatamente 503. A página de erros define 503 como 'no available model provider that meets your routing requirements', mas não liga isso a require_parameters. A página de seleção de provedor cita 404 em outro caso: provider.only somado aos provedores permitidos da conta sem interseção.
- Se um OGG/Opus do WhatsApp é aceito como format 'ogg'. A página de transcrição lista ogg como 'Ogg Vorbis', mas cita '24 kbps Opus voice notes' e 'prefer mp3 or opus for long recordings'. Opus não está na lista de formatos. Precisa de teste real.
- Formato exato da parte input_audio no chat completions: a página de áudio não mostra exemplo nem os nomes data/format.
- Se GET /api/v1/models exige chave na prática. A referência declara Bearer de forma global, e o FAQ não diz.
- Se GET /api/v1/models/{author}/{slug}/endpoints exige management key. Só o exemplo do 403 sugere que sim. A latência e o throughput voltam null sem chave ou cookie.
- Se GET /api/v1/key é gratuito: nenhuma página diz isso.
- Suporte a 'strict' nas tools: a palavra não aparece na página de tool calling.
- Interação de models[] (fallback) com tools e require_parameters: não documentada.
- Modalidades de entrada do claude-sonnet-5.5. A página /providers mostra o campo 'Modalities' sem os valores, então 'não aceita áudio' e 'aceita imagem' não foram confirmados para ele. Para o Haiku 5.5, texto e imagem estão confirmados.
- Áudio de entrada do google/gemini-3.8-flash e o preço do áudio. Um trecho de busca atribuído à página da OpenRouter fala em 'Input Audio $0.75/M' e entrada de texto, imagem, vídeo, arquivo e áudio, mas a leitura da página não mostrou isso.
- Duração do selo '50% off' do Gemini 3.8 Flash. Um blog não oficial (techplained) diz que o preço de lançamento dobra em 1/1/2027: não confirmado.
- Modalidades de entrada (imagem/áudio) do openai/gpt-6-luna.
- Se a saída 'opus' do chat completions com áudio vem em container OGG.
- Formato da chave 'sk-or-v1-...': aparece só no label de exemplo do /key. A página de autenticação não especifica o formato.
- Valor mínimo de compra de créditos: nenhuma página informa (o pricing diz 'no minimums').
- Limite de quantidade e de tamanho de imagens por requisição: 'varia por provedor e modelo'.
- Preço dos modelos de transcrição (por segundo ou por token): não lido em nenhuma página.
- Comportamento da OpenRouter quando o follow-up da tool cai em outro provedor (Anthropic direto, Vertex ou Bedrock). A Anthropic diz que os blocos de raciocínio do Sonnet 5.5 e do Haiku 5.5 ficam presos à conta que os gerou. Não achei como a OpenRouter trata isso.

**Lacunas que importam para o desenho:**

- Raciocínio sempre ligado no claude-sonnet-5.5 (e ligado por padrão no Haiku 5.5). Os tokens de raciocínio são cobrados como saída e contam no max_tokens. Se o raciocínio esgotar o max_tokens, a resposta volta com finish_reason 'length' e texto vazio, e mesmo assim é cobrada. A SDR precisa de um max_tokens folgado e de tratar a resposta vazia. Fonte: https://openrouter.ai/docs/guides/best-practices/reasoning-tokens
- O /models tem o campo reasoning.mandatory. Quando é true, a tela não deve oferecer 'desligar raciocínio' nem mandar effort 'none'. O seletor de modelo precisa ler esse campo (e default_effort/supported_efforts) para mostrar o controle de esforço.
- Na Anthropic, mudar o prompt de sistema ou o tools no meio de um ciclo de tools invalida os blocos de raciocínio (erro 400 ou descarte). Na SDR, o prompt com dados do lead e do Contexto não pode ser remontado entre a chamada e a devolução da tool da mesma rodada. Fonte: https://platform.claude.com/docs/en/build-with-claude/thinking
- Os blocos de raciocínio do Sonnet 5.5 e do Haiku 5.5 ficam presos à conta que os gerou. Na OpenRouter, um ciclo de tools que trocar de provedor (Anthropic → Vertex/Bedrock) pode perder o raciocínio. Isso reforça enviar session_id (o 'sticky routing' segura o mesmo provedor por 10 min) ou fixar o provedor. provider.order desliga o sticky.
- A pesquisa deixou a saída de voz (TTS) como não verificada, mas ela existe: POST /api/v1/audio/speech, response_format só 'mp3' ou 'pcm' (padrão pcm), resposta em bytes brutos, cobrança quase sempre por caractere. Não há saída OGG/Opus, e a nota de voz do WhatsApp exige .ogg com Opus, mono, voice:true. Responder com áudio exigiria converter, o que não existe nativo no Workers. Fontes: https://openrouter.ai/docs/guides/overview/multimodal/tts.md e https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/audio-messages
- Chaves criadas no onboarding da OpenRouter vêm com limite de US$ 100 e expiram em 180 dias, e a doc recomenda pôr limite de crédito em toda chave. A tela de configuração deve mostrar expires_at e limit_remaining vindos do /key e avisar antes de a chave vencer, senão a SDR para de responder sem aviso. Fonte: https://openrouter.ai/docs/api/reference/authentication
- Alternativa a colar a chave: a OpenRouter tem login OAuth PKCE (botão 'Conectar OpenRouter', redireciona para openrouter.ai/auth e troca o code por uma chave em POST /api/v1/auth/keys). Isso evita copiar e colar e ainda grava a chave no servidor. Decisão de produto para o Davi. Fonte: https://openrouter.ai/docs/guides/overview/auth/oauth
- Erro 402 tem três origens em error.metadata.limit_source: openrouter_in_flight_budget (esperar o Retry-After e repetir), openrouter_key_limit (limite da chave esgotado) e openrouter_credits (sem saldo). A SDR deve tratar cada uma diferente e avisar o administrador nas duas últimas. Fonte: https://openrouter.ai/docs/api/reference/limits
- Mostrar a chave salva como '4 primeiros caracteres + ***' não diferencia nada na OpenRouter, porque toda chave começa com 'sk-or'. O /key devolve um label já mascarado (ex.: 'sk-or-v1-au7...890'), que serve melhor para identificar qual chave está salva.
- Confirmado (era incerteza): openai/gpt-6-luna aceita tools e tool_choice, listados na página de API do modelo (https://openrouter.ai/openai/gpt-6-luna/llms.txt). Também conferem os preços e contextos dos 4 modelos sugeridos: Haiku 5.5 a US$ 0,10/0,50 (lançado em 07/10/2026), Sonnet 5.5 a US$ 2/10 (28/09/2026), Gemini 3.8 Flash a US$ 0,75/3,75 com '50% off' (02/09/2026) e GPT-6 Luna a US$ 0,10/0,50 (22/09/2026). Os preços de UE (0,11/0,55 e 2,20/11) só valem no roteamento europeu, que exige plano Business ou Enterprise.
- Confirmado (estava como 'pode'): no plano gratuito, 'Failed attempts count toward that daily cap' (https://openrouter.ai/pricing). Os créditos 'podem' expirar em 1 ano: o FAQ diz 'reserve the right'. Reembolso só em 24 h, e a taxa da plataforma não é reembolsável.
- Existem mais modelos de transcrição que os citados: openai/gpt-transcribe, openai/gpt-4o-mini-transcribe, openai/whisper-large-v3-turbo e google/gemini-3.5-transcribe. A transcrição em JSON também aceita input_audio.url em modelos que baixam por URL, e aí o teto de 25 MB não vale. Base64 acima de 25 MB só funciona em modelos OpenAI e Groq.
- Limite do servidor (Cloudflare Workers, fora da OpenRouter): ctx.waitUntil só estende a execução por 30 s depois de responder ao webhook, o CPU padrão é 30 s e a memória 128 MB. Transcrição (timeout de 60 s no provedor) mais várias idas e voltas de tool numa rodada pode passar desse tempo se o processamento rodar depois de responder ao webhook. É preciso decidir onde roda o ciclo do motor (fila ou rotina agendada). Fonte: https://developers.cloudflare.com/workers/platform/limits/
- Requisições com tools usam 'Auto Exacto': a OpenRouter ordena os provedores pela taxa de erro em chamadas de tool. O filtro min_tool_success_rate do /models usa o mesmo sinal e pode servir para a lista de modelos da tela.
- O campo 'user' vai para a OpenRouter. Não mande o telefone do lead em texto puro: use um id interno ou um hash (cuidado com a LGPD).

---

## 4. Camada única para os 3 motores

### Resumo

Dá para ter um motor único e trocável. O caminho mais curto e seguro é o Vercel AI SDK v7: o pacote `ai` estava na 7.0.155 em 27/10 e a própria Cloudflare documenta o uso dele dentro de um Worker. Ele traz os pacotes @ai-sdk/anthropic, @ai-sdk/openai e @openrouter/ai-sdk-provider, que recebem a chave colada na tela no momento da chamada, já fazem o loop de ferramentas e devolvem o uso de tokens num formato igual para os três. O ponto fraco é o áudio. A Anthropic não aceita áudio. A transcrição da OpenAI hoje lista mp3, mp4, mpeg, mpga, m4a, wav e webm, sem OGG (o formato do áudio do WhatsApp). A OpenRouter e a Groq listam OGG. Por isso a transcrição deve ser uma etapa separada, com chave própria e opcional. O custo deve ser gravado a cada chamada: a OpenRouter já devolve o valor em dólar, e para Anthropic e OpenAI calculamos a partir de uma tabela de preços nossa.

### 0. Onde roda o servidor do app (conferido no repositório)

- O comentário em /work/fresh-start/vite.config.ts diz que o @lovable.dev/vite-tanstack-config já inclui o "nitro (build-only using cloudflare as a default target)". O nitro é a ferramenta que empacota o servidor, e aqui o destino padrão é a Cloudflare.
- /work/fresh-start/src/server.ts exporta `fetch(request, env, ctx)`, que é a assinatura de um Cloudflare Worker.
- Conclusão: o servidor deve rodar em Cloudflare Workers. Não está confirmado em qual plano a Lovable Cloud roda o Worker (o gratuito tem limites bem menores, veja a seção 3), nem se o código do app consegue usar `ctx.waitUntil`, Queues ou Cron.
- No /work/fresh-start/package.json ainda não há nenhum pacote de IA (nem `ai`, nem `@anthropic-ai/sdk`, nem `openai`). Há `zod ^3.25.76`, e não confirmei se o AI SDK v7 aceita essa versão do zod.

### 1. Diferenças de formato entre os 3 motores

| Item | Anthropic (Messages API) | OpenAI | OpenRouter |
|---|---|---|---|
| Onde fica o system | Parâmetro `system` no topo da requisição | Responses: parâmetro `instructions`, ou papel `system`/`developer`. Chat Completions: papéis `developer`/`system` | Papel `system` dentro de `messages` (formato da OpenAI) |
| Papéis | `user` e `assistant` (o resultado de tool vai dentro de `user`) | Chat: `developer`, `system`, `user`, `assistant`, `tool`. Responses: itens de entrada (`user`, `assistant`, `system`, `developer`) | `user`, `assistant`, `system`, `tool` |
| Chamada de tool | Bloco `tool_use` com `id` (ex.: `toolu_...`), `name` e `input` (objeto pronto) | Chat: `tool_calls[]` com `id` e `function.name`/`function.arguments` (JSON em texto, que pode vir inválido). Responses: item `function_call` com `call_id` e `arguments` (texto JSON) | Igual ao Chat Completions: `tool_calls[]` com `id` |
| Como volta o resultado | Mensagem `user` com bloco `tool_result` (`tool_use_id`, `content`, `is_error` opcional). Os `tool_result` vêm PRIMEIRO na mensagem e logo depois do `tool_use` | Chat: mensagem `role: tool` com `tool_call_id`. Responses: item `function_call_output` com `call_id` e `output` (normalmente texto) | Mensagem `role: tool` com `tool_call_id`. O `tools` precisa ir em toda requisição do loop |
| Chamadas paralelas | Várias `tool_use` na mesma resposta. Todos os resultados voltam numa única mensagem `user` | `parallel_tool_calls` (false = no máximo 1 por vez) | `parallel_tool_calls` (padrão true na maioria dos modelos) |
| Imagem | Bloco `image` com origem `base64` (jpeg, png, gif, webp), `url` ou `file` | Chat: `image_url`. Responses: `input_image` | `image_url` (URL ou base64) |
| Áudio de entrada | Não existe bloco de áudio na Messages API. A camada compatível com OpenAI descarta áudio | Chat Completions: `input_audio` só com `wav` ou `mp3`, em modelos de áudio (a doc cita `gpt-audio-1.5`). A doc da Responses API não cobre entrada de áudio | `input_audio` em base64 com `format` (lista wav, mp3, aiff, aac, ogg, flac, m4a...). O suporte varia por modelo. URL não é aceita |
| Motivo de parada | `stop_reason`: `end_turn`, `max_tokens`, `stop_sequence`, `tool_use`, `pause_turn`, `refusal`, `model_context_window_exceeded` | Chat: `finish_reason` = `stop`, `length`, `tool_calls`, `content_filter`. Responses: `status` = `completed`, `incomplete`, `failed`, etc. | `finish_reason` normalizado (`tool_calls`, `stop`, `length`, `content_filter`, `error`) mais `native_finish_reason` (o valor original) |
| Uso (usage) | `input_tokens` (SEM o cache), `cache_read_input_tokens`, `cache_creation_input_tokens`, `cache_creation.{ephemeral_5m,1h}`, `output_tokens`. Total de entrada = soma dos três | Chat: `prompt_tokens`, `prompt_tokens_details.cached_tokens/cache_write_tokens/audio_tokens`, `completion_tokens_details.reasoning_tokens`. Responses: `input_tokens`, `input_tokens_details.cached_tokens/cache_write_tokens`, `output_tokens_details.reasoning_tokens` | `prompt_tokens`, `completion_tokens`, os mesmos detalhes, e também **`cost`** (em dólar), `cost_details`, `is_byok`. Sempre incluído |
| Custo em dinheiro na resposta | Não vem | Não vem | Vem em `usage.cost` |

Cuidados atuais da Anthropic:
- Opus 5.5, Sonnet 5.5, Fable 5.1 e Mythos 5.1 dão erro 400 com `tool_choice` `any` ou `tool`. Nesses modelos, use `auto`.
- A versão de API `2026-10-21` (lançada há uma semana) removeu `temperature`, `top_p` e `top_k`: mandar qualquer um deles dá 400. Já nos modelos 4.7 em diante, `temperature` abaixo de 1 dá erro.

### 2. Opções para unificar (formato interno único)

A opção mais simples seria um único `fetch` no formato Chat Completions da OpenAI para os três, já que a Anthropic tem uma camada compatível em `https://api.anthropic.com/v1/`. Ela não serve. A própria Anthropic diz que essa camada "não é considerada uma solução de produção". Nela o `strict` (que obriga a tool a seguir o esquema) é ignorado, não há cache de prompt e o áudio é descartado. Os detalhes de uso (`prompt_tokens_details`) vêm sempre vazios, então o custo com cache fica errado.

As três alternativas reais:

(A) Vercel AI SDK v7
- Versão: `ai@7.0.155` em 27/10. Exige Node 22 ou mais e só funciona como ESM (import moderno).
- Roda em Workers: a doc da Cloudflare (AI Gateway + Vercel AI SDK) mostra `generateText`/`streamText` dentro de um Worker e pede `ai@^7`.
- Provedores: `createAnthropic({ apiKey })`, `createOpenAI({ apiKey })` (usa a Responses API por padrão; `openai.chat()` para Chat Completions) e `createOpenRouter({ apiKey })` do pacote `@openrouter/ai-sdk-provider`, cuja linha atual suporta `ai@^7`. A chave pode vir do banco a cada chamada.
- Formato interno único: mensagens com partes `text`, `file` (imagem ou áudio com `mediaType`), `tool-call` (`toolCallId`, `toolName`, `input`) e `tool-result` (`toolCallId`, `output`). O AI SDK converte para cada provedor.
- Loop de tools: `stopWhen` (padrão `isStepCount(1)`), `hasToolCall('nome')`, `prepareStep` (pode trocar modelo ou tools por passo), `onStepEnd` (uso por passo), `toolCallConcurrency` (1 = em sequência) e `timeout: { totalMs, stepMs }`. Um erro dentro do `execute` vira `tool-error`, e o modelo vê o erro no passo seguinte.
- Uso e custo: `usage` soma todos os passos e traz `inputTokens`, `inputTokenDetails.{noCacheTokens, cacheReadTokens, cacheWriteTokens}`, `outputTokens`, `outputTokenDetails.reasoningTokens` e `raw`. Na OpenRouter, o custo fica em `providerMetadata.openrouter.usage.cost`.
- Repetição em erro: `maxRetries` padrão 2.
- Limitações: mudou muitos nomes na v7 (`stepCountIs` virou `isStepCount`, `onStepFinish` virou `onStepEnd`, `system` virou `instructions`, `totalUsage` foi descontinuado), e tutoriais antigos não batem. A função `transcribe` não lista a OpenRouter. Há relato não oficial de que a v5 com zod estourava o limite de inicialização do Worker (sugerem import tardio). E é mais uma dependência grande.

(B) SDKs oficiais (`@anthropic-ai/sdk` e `openai`) com um adaptador nosso
- Os dois listam Cloudflare Workers como ambiente suportado, com timeout padrão de 10 min e 2 repetições automáticas (conexão, 408, 409, 429 e 5xx).
- A OpenRouter entra pelo SDK `openai` trocando a `baseURL`.
- A Anthropic tem `toolRunner` (beta) para o loop.
- O adaptador (converter mensagens, tools, uso e motivo de parada) e o loop ficam por nossa conta.

(C) `fetch` direto nas 3 APIs
- Zero dependência e controle total.
- Temos que escrever e manter três conversores, a repetição com espera, a leitura do `retry-after` e o tratamento de JSON inválido nos argumentos.
- O risco de erro sutil é maior, por exemplo a ordem dos `tool_result` na Anthropic ou os itens de raciocínio da OpenAI, que precisam voltar junto com o resultado da tool.

Recomendação técnica (premissa): (A), com o nosso formato interno salvo no banco em JSON neutro (texto, mídia, chamadas e resultados de tool com id). Assim dá para trocar de motor no meio da conversa sem perder o histórico.

### 3. Loop de ferramentas numa SDR: passos, tempo e repetição

Limites da Cloudflare (doc oficial):
- CPU por requisição HTTP: 10 ms no plano gratuito; no pago, 30 s por padrão e até 5 min.
- **O tempo esperando um `fetch()` NÃO conta como CPU.** Esperar a IA responder custa quase nada de CPU.
- Tempo de parede (relógio) de uma requisição HTTP: sem limite fixo enquanto o cliente continuar conectado. Se o cliente desconectar, o trabalho pendente pode ser cancelado.
- `ctx.waitUntil()`: só 30 s depois da resposta enviada. O que passar disso é cancelado.
- Cron e Queues: 15 min de relógio. Subrequisições: 50 no gratuito e 10.000 no pago. Memória: 128 MB.

Consequência: uma rodada com 3 a 5 chamadas de IA pode levar de 20 s a mais de 60 s. Ela não deve rodar num `waitUntil` depois de responder ao webhook do WhatsApp.

Caminhos possíveis (decisão de arquitetura pendente):
- (a) A rodada roda numa requisição que fica conectada até o fim.
- (b) Supabase Edge Function: 150 s de relógio no plano gratuito e 400 s no pago, 2 s de CPU, e espera não conta.
- (c) Cloudflare Queues: não sei se a Lovable expõe.
- Para disparar pelo banco, o `pg_net` tem timeout padrão de 2 s (pode ser ajustado). Se ele desistir, o Worker do outro lado pode ser cancelado.

Ajustes do loop (premissas técnicas):
- `stopWhen: [isStepCount(6), hasToolCall('passar_para_humano')]`.
- `timeout: { totalMs: ~90000, stepMs: ~40000 }`.
- `maxRetries: 2`.
- `toolCallConcurrency: 1`, para mover etapa, atualizar contato e mandar mídia em ordem.
- Cada tool que grava usa como chave de idempotência (ou seja, não grava duas vezes a mesma coisa) `rodada_id + toolCallId`, porque uma repetição pode executar a tool de novo.
- Uma trava por conversa, para duas rodadas do mesmo lead não rodarem juntas.
- Ao atingir o limite de passos, mandar uma mensagem segura ou passar para humano, e registrar o motivo.

Repetição em 429/5xx:
- Anthropic: 429 `rate_limit_error` (o de teto de gasto vem sem `retry-after` e não adianta repetir), 500, 504 e 529 `overloaded_error`. O SDK oficial repete 2 vezes com espera crescente e respeita o `retry-after`.
- OpenAI: o SDK repete 2 vezes (408, 409, 429, 5xx).
- OpenRouter: troca sozinha de provedor em 5xx e em limite de uso. O 402 (sem crédito) não foi confirmado na doc lida.
- AI SDK: `maxRetries` cobre falhas no início da chamada; `streamRetries` cobre falhas no meio do streaming.
- Regra prática: 401/402/403 e 400 não se repetem, vão para um alerta na tela de Configuração (chave inválida, sem saldo). 429 e 5xx repetem até 2 vezes. Se ainda falhar, a rodada fica como "falhou" para reprocessar, sem responder pela metade.

### 4. Áudio do WhatsApp (OGG/Opus)

Situação de cada motor:
- Anthropic: não aceita áudio. Precisa transcrever antes.
- OpenAI, transcrição (`/v1/audio/transcriptions`): o modelo recomendado é `gpt-transcribe`, a US$ 0,0045/min. `whisper-1`, `gpt-4o-transcribe` e `gpt-4o-mini-transcribe` (US$ 0,003/min, estimado) foram descontinuados e desligam em 26/02/2027. Limite de 25 MB.
  - **Os formatos listados hoje são mp3, mp4, mpeg, mpga, m4a, wav e webm. OGG não aparece.** Precisa testar com um áudio real do WhatsApp. Se for recusado, converter dentro do Worker não é viável, porque lá não há ffmpeg.
- OpenAI, áudio dentro do chat (`input_audio`): só wav ou mp3, a US$ 10 por 1M de tokens de áudio (`gpt-audio-mini`) ou US$ 32 (`gpt-audio`). Esbarra no mesmo problema do OGG. Descartar.
- OpenRouter, transcrição (`/api/v1/audio/transcriptions`): JSON com `input_audio.data` em base64 e `format`, ou multipart no estilo da OpenAI, até 25 MB. Lista ogg ("Ogg Vorbis"; o Opus não é citado). Modelos: `openai/whisper-1`, `openai/whisper-large-v3`, `openai/whisper-large-v3-turbo`, `openai/gpt-4o-transcribe`, `microsoft/mai-transcribe-2` e outros. Devolve `usage.seconds` e `usage.cost`. O preço por minuto não foi confirmado: o Whisper é cobrado por segundo e os modelos novos por token.
- OpenRouter, áudio dentro do chat: só modelos com áudio na entrada. O preço do token de áudio não foi confirmado.
- Groq (outra API, compatível com OpenAI): `whisper-large-v3-turbo` aceita `ogg`. Cobra no mínimo 10 s por áudio. Preço de US$ 0,04 por hora (cerca de US$ 0,00067/min), tirado do anúncio oficial da Groq via busca; a página de preços não abriu, então trate como não confirmado.

Saídas, por motor escolhido:
1. Motor OpenRouter: transcrever na própria OpenRouter com a MESMA chave. Não precisa de chave extra, e o custo vem em `usage.cost`.
2. Motor OpenAI: usar `gpt-transcribe` com a mesma chave, se aceitar OGG no teste. Se não aceitar, cair para a opção 3.
3. Motor Anthropic: um campo opcional "Chave para transcrição" na Configuração, com provedor OpenRouter, OpenAI ou Groq. Sem essa chave, o áudio entra como marcador visível ("[áudio não transcrito]") e a IA pede para o lead escrever, ou a conversa vai para humano (decisão do Davi).

Custo de um áudio de 30 s:
- gpt-transcribe: cerca de US$ 0,00225.
- gpt-4o-mini-transcribe: cerca de US$ 0,0015 (até fev/2027).
- Groq turbo: cerca de US$ 0,00033 (não confirmado).
- OpenRouter: o valor vem por chamada; a tarifa não foi confirmada.

Em todos os casos o áudio é baixado do WhatsApp pelo servidor e enviado em base64 ou bytes. Imagem: os três aceitam JPEG/PNG/WEBP em base64, então a imagem do WhatsApp entra direto como parte `file` com `mediaType` `image/jpeg`.

### 5. Registrar custo por conversa de forma igual nos 3

Regra: gravar uma linha por chamada à API (cada passo do loop e cada transcrição), no `onStepEnd`, e não só no fim. Assim uma rodada que falha no meio também deixa registrado o que gastou.

Campos sugeridos (premissa técnica):
- `conversa_id`, `rodada_id`, `passo`, `tipo` (chat ou transcrição), `provedor`, `modelo`.
- `tokens_entrada_total`, `tokens_cache_leitura`, `tokens_cache_escrita`, `tokens_saida`, `tokens_raciocinio`, `segundos_audio`.
- `custo_usd`, `origem_custo` (informado pelo provedor ou calculado pela tabela), `preco_id`, `request_id`, `uso_bruto` (JSON) e `criado_em`.

Como preencher:
- **OpenRouter**: `custo_usd` vem de `usage.cost` (no AI SDK, `providerMetadata.openrouter.usage.cost`). Na transcrição, vem de `usage.cost`.
- **Anthropic e OpenAI**: a API não devolve dinheiro. O custo é calculado com uma tabela `ia_precos` (provedor, modelo, preço por 1M de entrada, cache lido, cache escrito, saída, preço por minuto de áudio e `vigente_desde`).
  - O endpoint `/v1/models` da Anthropic não traz preço. O `/api/v1/models` da OpenRouter traz `pricing.*` e serve para conferência.
  - Exemplos de preço oficial na OpenAI: `gpt-5.4-mini` custa US$ 0,75 de entrada, US$ 0,075 de entrada em cache e US$ 4,50 de saída por 1M.
  - Na Anthropic, a escrita em cache custa 1,25x (5 min) ou 2x (1 h) do preço de entrada, e a leitura 0,1x (0,05x no Opus 5.5 e no Sonnet 5.5).
- Normalização: usar o `usage` do AI SDK, em que `inputTokens` é o total e `inputTokenDetails` traz a divisão. Ele já resolve a diferença de que, na Anthropic, `input_tokens` NÃO inclui o cache.
- Guardar sempre em dólar. A conversão para real e a regra de exibição são decisão do Davi.

### Opções comparadas

- Mais simples: um fetch no formato OpenAI para os 3, usando a camada compatível da Anthropic. Prós: um formato só e pouco código. Contras: a Anthropic diz que a camada não é para produção; ignora o strict; sem cache de prompt; descarta áudio; detalhes de uso sempre vazios, então o custo com cache sai errado. Custo: o mais baixo para construir, o mais alto em risco. Descartada.
- A) Vercel AI SDK v7 (ai@7.0.155 com @ai-sdk/anthropic, @ai-sdk/openai e @openrouter/ai-sdk-provider). Prós: roda em Worker (doc da Cloudflare com ai@^7); chave passada na hora da chamada; loop pronto (stopWhen, isStepCount, hasToolCall, prepareStep, onStepEnd, toolCallConcurrency, timeout); uso igual para os 3; custo da OpenRouter no providerMetadata; maxRetries 2. Contras: dependência grande; muitos nomes trocados na v7; exige Node 22 e ESM; compatibilidade com zod 3 e tempo de inicialização no Worker a testar; transcribe não cobre a OpenRouter. Custo: menor esforço para construir, só pacotes gratuitos.
- B) SDKs oficiais (@anthropic-ai/sdk e openai, com a OpenRouter via baseURL) mais um adaptador nosso. Prós: ambos suportam Cloudflare Workers oficialmente; repetição automática (408/409/429/5xx); acesso a tudo de cada API. Contras: o conversor de mensagens, tools e uso e o loop ficam por nossa conta, com 2 SDKs para manter. Custo: esforço médio a alto.
- C) fetch direto nas 3 APIs. Prós: zero dependência e controle total, com o menor peso no Worker. Contras: três conversores, repetição com retry-after, validação de JSON e regras de ordem (tool_result primeiro na Anthropic; itens de raciocínio da OpenAI) para manter à mão; risco de erro sutil. Custo: o maior esforço e a maior manutenção.
- Áudio 1, com o motor OpenRouter: transcrição na própria OpenRouter (/api/v1/audio/transcriptions) com a mesma chave. Prós: não precisa de chave extra; lista ogg; custo em usage.cost. Contras: tarifa por minuto não confirmada; Opus dentro do OGG não confirmado. Custo: por segundo (Whisper) ou por token.
- Áudio 2, com o motor OpenAI: gpt-transcribe com a mesma chave. Prós: oficial, US$ 0,0045/min. Contras: a doc atual não lista OGG (precisa de teste real); modelos antigos desligam em 26/02/2027. Custo: cerca de US$ 0,00225 por áudio de 30 s.
- Áudio 3, com o motor Anthropic: chave extra opcional só para transcrição (OpenRouter, OpenAI ou Groq). Prós: funciona com qualquer motor. Contras: mais um campo e uma chave para o cliente; sem a chave, o áudio fica sem resposta automática. Custo: o do provedor escolhido (Groq turbo ~US$ 0,04/h, mínimo de 10 s, não confirmado).

### Riscos

- OGG/Opus do WhatsApp: a doc atual de transcrição da OpenAI não lista ogg, e a OpenRouter cita 'Ogg Vorbis'. Sem teste com um áudio real, a transcrição pode falhar, e no Worker não há ffmpeg para converter.
- Rodada longa no Workers: waitUntil corta em 30 s e o trabalho pode ser cancelado se o cliente desconectar. Um loop de 4 a 6 passos pode passar disso se rodar depois de responder ao webhook.
- Plano do Worker na Lovable Cloud desconhecido: no gratuito são 10 ms de CPU e 50 subrequisições por invocação, o que pode estourar com JSON grande, base64 de áudio e várias tools.
- Repetição automática (maxRetries/streamRetries) pode executar uma tool de novo (mover etapa, mandar mídia duas vezes). Precisa de chave de idempotência por toolCallId.
- Modelos novos da Anthropic dão 400 com tool_choice any/tool e com temperature; a versão de API 2026-10-21 removeu temperature/top_p/top_k. Um ajuste genérico de temperatura na tela quebraria esses modelos.
- Na OpenRouter, nem todo modelo suporta tools; o README do provider avisa que alguns listados não funcionam com o AI SDK. A lista de modelos da tela deve filtrar supported_parameters=tools e ser testada.
- AI SDK v7 é recente (renomeações, Node 22, só ESM). Compatibilidade com zod ^3.25 do projeto e tempo de inicialização no Worker não confirmados.
- Chave colada na tela: vira segredo no banco de um projeto que será remixado. Precisa ficar só no servidor (nunca voltar ao navegador, mostrar só os 4 últimos caracteres) e ser protegida (ex.: Supabase Vault). Não pesquisado a fundo aqui.
- Texto do lead e resultado de tools ('Contexto') podem trazer instruções maliciosas (injeção de prompt). A doc da Anthropic recomenda manter conteúdo externo dentro de tool_result, não no system.
- Custo calculado por tabela (Anthropic/OpenAI) fica errado se a tabela não for atualizada quando o preço mudar.

### Incertezas da pesquisa

- Plano e recursos do Worker na Lovable Cloud (gratuito ou pago; se ctx.waitUntil, Queues ou Cron estão acessíveis ao app TanStack Start): não confirmado.
- Se a transcrição da OpenAI (gpt-transcribe) aceita o OGG/Opus do WhatsApp: a doc atual não lista ogg; só um teste com áudio real resolve.
- Se a OpenRouter e a Groq aceitam Opus dentro do OGG (a doc cita 'ogg'/'Ogg Vorbis'): não confirmado.
- Preço por minuto da transcrição na OpenRouter (whisper-1, whisper-large-v3-turbo) e preço do token de áudio dos modelos de chat com áudio na OpenRouter: não confirmados (só o usage.cost por chamada).
- Preço da Groq (US$ 0,04/h no turbo) visto só pelo anúncio oficial via busca; a página de preços não abriu.
- Se o AI SDK v7 funciona com zod ^3.25 (versão do projeto) e cabe no tempo de inicialização do Worker: não confirmado.
- Se o AI SDK v7 exige a flag nodejs_compat no Worker: a doc da Cloudflare não cita; não confirmado.
- Valores de incomplete_details.reason da Responses API da OpenAI: não lidos na doc.
- Se prompt_tokens/input_tokens da OpenAI incluem os cached_tokens (o que muda a soma do custo): não confirmado nas páginas lidas; o AI SDK normaliza, mas vale conferir.
- Data exata de lançamento do AI SDK 7.0.0: só fonte não oficial (25/06/2026).
- Comportamento do Evolution API (ou outro conector de WhatsApp) para entregar o áudio em outro formato: não pesquisado nesta tarefa.

### Fontes

- [AI SDK – Tools and tool calling (v7: isStepCount, onStepEnd, prepareStep, toolCallConcurrency)](https://ai-sdk.dev/docs/ai-sdk-core/tools-and-tool-calling)
- [AI SDK – Migration guide 7.0](https://ai-sdk.dev/docs/migration-guides/migration-guide-7-0)
- [AI SDK – generateText reference (maxRetries, timeout, usage, finishReason)](https://ai-sdk.dev/docs/reference/ai-sdk-core/generate-text)
- [AI SDK – Error handling (maxRetries, streamRetries)](https://ai-sdk.dev/docs/ai-sdk-core/error-handling)
- [AI SDK – Prompts (partes file, tool-call, tool-result)](https://ai-sdk.dev/docs/foundations/prompts)
- [AI SDK – Transcription (transcribe)](https://ai-sdk.dev/docs/ai-sdk-core/transcription)
- [AI SDK – Anthropic provider](https://ai-sdk.dev/providers/ai-sdk-providers/anthropic)
- [AI SDK – OpenAI provider](https://ai-sdk.dev/providers/ai-sdk-providers/openai)
- [AI SDK – OpenRouter community provider](https://ai-sdk.dev/providers/community-providers/openrouter)
- [GitHub vercel/ai releases (ai@7.0.155 em 27/10)](https://github.com/vercel/ai/releases)
- [GitHub OpenRouterTeam/ai-sdk-provider (linha v7, uso e custo)](https://github.com/OpenRouterTeam/ai-sdk-provider)
- [Cloudflare Workers – Limits](https://developers.cloudflare.com/workers/platform/limits/)
- [Cloudflare Workers – Context (waitUntil)](https://developers.cloudflare.com/workers/runtime-apis/context/)
- [Cloudflare AI Gateway – Vercel AI SDK (ai@^7 dentro de Worker)](https://developers.cloudflare.com/ai-gateway/integrations/vercel-ai-sdk/)
- [Anthropic – Define tools (tool_choice, restrições por modelo)](https://platform.claude.com/docs/en/agents-and-tools/tool-use/implement-tool-use)
- [Anthropic – Handle tool calls (tool_result, is_error, ordem)](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls)
- [Anthropic – Messages API (system, blocos de conteúdo, imagem)](https://platform.claude.com/docs/en/api/messages)
- [Anthropic – Handling stop reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons)
- [Anthropic – Prompt caching (campos de uso e multiplicadores)](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)
- [Anthropic – Errors](https://platform.claude.com/docs/en/api/errors)
- [Anthropic – Versions (2026-10-21)](https://platform.claude.com/docs/en/api/versioning)
- [Anthropic – TypeScript SDK (runtimes, retries, toolRunner)](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/typescript)
- [Anthropic – OpenAI SDK compatibility (limitações)](https://platform.claude.com/docs/en/api/openai-sdk)
- [Anthropic – List Models](https://platform.claude.com/docs/en/api/models/list)
- [Anthropic – Pricing](https://platform.claude.com/docs/en/about-claude/pricing)
- [OpenAI – Function calling](https://developers.openai.com/api/docs/guides/function-calling)
- [OpenAI – Speech to text (formatos, gpt-transcribe, descontinuação)](https://developers.openai.com/api/docs/guides/speech-to-text)
- [OpenAI – Audio in Chat Completions](https://developers.openai.com/api/docs/guides/audio-chat-completions)
- [OpenAI – Pricing](https://developers.openai.com/api/docs/pricing)
- [OpenAI – Chat Completions create (reference)](https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create)
- [OpenAI – Responses create (reference)](https://developers.openai.com/api/reference/resources/responses/methods/create)
- [OpenAI – Transcriptions create (reference)](https://developers.openai.com/api/reference/resources/audio/subresources/transcriptions/methods/create)
- [openai-node (runtimes, retries)](https://github.com/openai/openai-node)
- [OpenRouter – Tool calling](https://openrouter.ai/docs/guides/features/tool-calling)
- [OpenRouter – API reference overview (finish_reason, usage, fallback)](https://openrouter.ai/docs/api/reference/overview)
- [OpenRouter – Usage accounting (cost sempre incluído)](https://openrouter.ai/docs/use-cases/usage-accounting)
- [OpenRouter – Audio input](https://openrouter.ai/docs/features/multimodal/audio)
- [OpenRouter – Speech-to-text](https://openrouter.ai/docs/guides/overview/multimodal/stt)
- [OpenRouter – Transcription on OpenRouter (tutorial do blog oficial)](https://openrouter.ai/blog/tutorials/transcription-on-openrouter/)
- [OpenRouter – Models API](https://openrouter.ai/docs/guides/overview/models)
- [Groq – Speech to text (formatos, mínimo de 10 s)](https://console.groq.com/docs/speech-to-text)
- [Groq – anúncio do Whisper Large v3 Turbo (US$ 0,04/h, visto só pelo resultado de busca)](https://groq.com/whisper-large-v3-turbo-now-available-on-groq-combining-speed-quality-for-speech-recognition/)
- [Supabase – Edge Functions limits](https://supabase.com/docs/guides/functions/limits)
- [Supabase – pg_net](https://supabase.com/docs/guides/database/extensions/pg_net)
- [issoh.co.jp – AI SDK v6 x v7 (data de lançamento da v7, não usada como fato)](https://www.issoh.co.jp/tech/details/10402/) (não oficial)
- [Agregadores de preço da OpenRouter (getmaxim.ai/bifrost), consultados e descartados por divergência](https://www.getmaxim.ai/bifrost/llm-cost-calculator/provider/openrouter/model/gemini-2.5-flash) (não oficial)

### Conferência

**Veredito.** A pesquisa é confiável no essencial. Quase todos os ids, preços, endpoints, limites e formatos de tool calling que conferi batem com a doc oficial atual. Há um erro de verdade: as repetições automáticas do AI SDK não reexecutam ferramentas que já rodaram. Há também dois números incompletos (o tempo das Edge Functions do Supabase e o desconto de cache da Anthropic) e faltam pontos importantes para a chave colada na tela: o cabeçalho de workspace da Anthropic, a validação da chave, os blocos de raciocínio ao trocar de motor ou de chave, e preços que mudam por faixa.

**Corrigido pela conferência** (vale sobre o texto da pesquisa):

- **Pesquisa dizia:** Riscos e seção 3: a repetição automática do AI SDK (maxRetries/streamRetries) pode executar uma tool de novo (mover etapa, mandar mídia duas vezes).
  **Correção:** A doc do AI SDK diz o contrário. Na repetição, os passos que já terminaram, com as chamadas e os resultados de tool, não são refeitos. As tools locais de uma tentativa que falhou nem chegam a rodar. Só tools executadas no servidor do provedor podem se repetir. Além disso, o maxRetries só cobre falhas no início da chamada ao modelo, e o streamRetries vem desligado quando não é informado. A chave de idempotência (rodada_id + toolCallId) continua necessária, mas por outros motivos: o reprocessamento de rodada que nós mesmos fazemos e o webhook do WhatsApp entregue em dobro.
  **Fonte:** https://ai-sdk.dev/docs/ai-sdk-core/error-handling
- **Pesquisa dizia:** Seção 5: na Anthropic, a leitura de cache custa 0,1x do preço de entrada (0,05x no Opus 5.5 e no Sonnet 5.5).
  **Correção:** Está incompleto. O Claude Fable 5.1 e o Claude Mythos 5.1 cobram 0,025x na leitura de cache. Só os demais modelos usam 0,1x. A escrita continua em 1,25x (5 min) e 2x (1 h).
  **Fonte:** https://platform.claude.com/docs/en/build-with-claude/prompt-caching
- **Pesquisa dizia:** Seção 3, caminho (b): a Supabase Edge Function tem 150 s de relógio no plano gratuito e 400 s no pago.
  **Correção:** Em todos os planos existe também um tempo máximo de 150 s sem resposta ("request idle timeout"). Se a função não responder nesse prazo, volta 504. Os 400 s do plano pago valem para a vida da instância, por exemplo para uma tarefa em segundo plano com EdgeRuntime.waitUntil, e não para uma resposta síncrona. A memória é 256 MB.
  **Fonte:** https://supabase.com/docs/guides/functions/limits
- **Pesquisa dizia:** Seção 0 e incertezas: não está confirmado se o AI SDK v7 aceita o zod ^3.25 do projeto. [incerteza resolvida, não é erro]
  **Correção:** Aceita. O ai@7.0.155 declara peerDependencies "zod": "^3.25.76 || ^4.1.8", e o package.json do projeto tem zod ^3.25.76. O mesmo pacote declara engines node >=22 e type module.
  **Fonte:** https://registry.npmjs.org/ai/7.0.155
- **Pesquisa dizia:** Seção 3: o 402 (sem crédito) da OpenRouter não foi confirmado na doc lida. [incerteza resolvida]
  **Correção:** Está confirmado. 402 = conta ou chave sem crédito suficiente, e normalmente não adianta repetir. A exceção é um 402 de orçamento que vem com Retry-After. O 403 pode ser bloqueio de moderação ou de guardrail, com o motivo em error.metadata.
  **Fonte:** https://openrouter.ai/docs/api/reference/errors-and-debugging
- **Pesquisa dizia:** Seção 4: preço da Groq (US$ 0,04/h no whisper-large-v3-turbo) visto só pelo anúncio; trate como não confirmado. [incerteza resolvida]
  **Correção:** A doc oficial da Groq confirma: whisper-large-v3-turbo a US$ 0,04/h e whisper-large-v3 a US$ 0,111/h, cobrança mínima de 10 s, ogg na lista de formatos (opus não aparece) e limite de 25 MB no plano gratuito (100 MB no dev).
  **Fonte:** https://console.groq.com/docs/speech-to-text
- **Pesquisa dizia:** Incertezas: não está confirmado se o input_tokens/prompt_tokens da OpenAI inclui os cached_tokens. [incerteza resolvida]
  **Correção:** Inclui. O cached_tokens é parte do total de entrada (exemplo da doc: 12000 - 4000 - 7000 = 1000 tokens comuns). A partir do GPT-5.6, a escrita em cache passa a ser cobrada: 1,25x (30 min) ou 2,5x (12 h). Nos modelos anteriores, a escrita não tem custo extra.
  **Fonte:** https://developers.openai.com/api/docs/guides/prompt-caching
- **Pesquisa dizia:** Seção 4: gpt-4o-mini-transcribe a US$ 0,003/min, estimado.
  **Correção:** Não é estimativa: a página de preços oficial lista US$ 0,003 por minuto. Lista também gpt-transcribe a US$ 0,0045/min, gpt-4o-transcribe e whisper-1 a US$ 0,006/min.
  **Fonte:** https://developers.openai.com/api/docs/pricing
- **Pesquisa dizia:** Incertezas: não está confirmado se o AI SDK v7 exige a flag nodejs_compat no Worker. [incerteza parcialmente resolvida]
  **Correção:** A Cloudflare liga nodejs_compat e nodejs_compat_v2 por padrão para datas de compatibilidade a partir de 2026-08-04. Entre 2024-09-23 e 2026-08-03 é preciso ligar a flag. Falta saber qual data de compatibilidade a Lovable usa.
  **Fonte:** https://developers.cloudflare.com/workers/runtime-apis/nodejs/

**Não confirmado:**

- Qual anthropic-version o @ai-sdk/anthropic v7 envia (2023-06-01 ou 2026-10-21). A doc do provider não diz. Na 2026-10-21, mandar temperature/top_p/top_k dá 400 em todos os modelos. O AI SDK não manda temperature por padrão desde a 5.0 (https://ai-sdk.dev/docs/ai-sdk-core/settings), então o risco só aparece se a tela expuser temperatura.
- Se o @openrouter/ai-sdk-provider (linha v7) preenche providerMetadata.openrouter.usage.cost sem a opção `usage: { include: true }`. O README do provider manda ligar essa opção. Já a doc da API da OpenRouter diz que o uso vem sempre e que `usage.include` foi descontinuado e não tem efeito. Testar.
- Se o gpt-transcribe aceita OGG/Opus do WhatsApp. O guia lista só mp3, mp4, mpeg, mpga, m4a, wav e webm, e a referência diz que os formatos dependem do modelo.
- Se a OpenRouter aceita Opus dentro de OGG. A tabela cita ogg como Ogg Vorbis, mas a mesma página recomenda "mp3 ou opus" para gravações longas. A Groq lista ogg, e opus não aparece.
- Preço por segundo ou minuto do Whisper na OpenRouter e preço do token de áudio dos modelos de chat com áudio. O /api/v1/models não tem chave de preço de áudio; só o usage.cost por chamada.
- Plano do Worker na Lovable Cloud, data de compatibilidade, e se o app TanStack Start acessa ctx.waitUntil, Queues ou Cron. Nenhuma doc oficial da Lovable encontrada trata disso.
- Versão do Node usada no build da Lovable (o AI SDK v7 declara engines node >=22; o repo tem @types/node ^22, o que não prova nada).
- Relato não oficial de que a v5 do AI SDK com zod estourava a inicialização do Worker. Não verifiquei. O limite oficial de inicialização é 1 s (https://developers.cloudflare.com/workers/platform/limits/).
- Se o AI SDK aceita áudio como parte file na OpenAI com os modelos atuais. A página de prompts ainda cita 'wav e mp3 com gpt-4o-audio-preview'.
- Valores de incomplete_details.reason da Responses API (não li).
- Data exata do lançamento do AI SDK 7.0.0 (só fonte não oficial).
- Se trocar de motor no meio da conversa funciona com os ids de tool de outro provedor (toolu_... repassado à OpenAI, call_... repassado à Anthropic) e com as partes de raciocínio salvas. Nenhuma doc cobre esse caso; precisa de teste.

**Lacunas que importam para o desenho:**

- Chave da Anthropic colada na tela: chaves pessoais ou de service account que não são presas a um workspace exigem o cabeçalho `anthropic-workspace-id` em toda requisição. Sem ele, volta 400 ("This API key is not scoped to a workspace..."). A tela precisa de um campo opcional de Workspace ID, ou de um aviso para criar a chave presa a um workspace. As chaves também podem expirar (3 h, 1 dia, 7 dias, 30 dias ou data própria) e passam a dar 401; isso deve virar alerta na Configuração. Fonte: https://platform.claude.com/docs/en/manage-claude/authentication
- Validação da chave sem gastar tokens (a pesquisa não cobre). Anthropic: GET /v1/models, que também devolve os recursos de cada modelo (image_input, tipos de thinking, ciclo de vida), mas não preço. Esse teste não prova o acesso ao /v1/messages, que pode falhar por falta do workspace. OpenAI: GET /v1/models; os cabeçalhos OpenAI-Organization e OpenAI-Project só são necessários para quem está em várias organizações ou usa chave de usuário antiga. OpenRouter: GET /api/v1/key devolve limit, limit_remaining e uso diário, semanal e mensal; o /api/v1/models não serve para validar. Conferir também se o modelo escolhido aparece na lista da chave.
- Raciocínio (thinking) da Anthropic. O Opus 5.5 e o Fable 5.1 sempre pensam e não aceitam desligar. O Sonnet 5.5 tem como mínimo `between_tools`. O Haiku 5.5 pode ser desligado. O raciocínio é cobrado como saída e aumenta o tempo de resposta. Dentro do loop de tools, os blocos de thinking precisam voltar sem nenhuma alteração. Um bloco reaproveitado é recusado com 400 se o system, as tools ou as mensagens anteriores mudaram (vale para contas criadas a partir de 31/08/2026). E o bloco do Haiku 5.5 só vale na conta que o gerou. Consequência para o formato interno neutro: ao remontar o histórico de rodadas anteriores, descartar as partes de raciocínio, porque o 'Contexto' e o system mudam e o administrador pode trocar de chave ou de conta. Fontes: https://platform.claude.com/docs/en/api/errors e https://platform.claude.com/docs/en/models/haiku-5-5/overview
- Preço por faixa: a tabela ia_precos precisa de faixas. O Haiku 5.5 custa US$ 0,10/0,50 por 1M até 100 mil tokens de prompt e US$ 0,50/2,50 acima disso. Os preços da OpenAI listados valem para até 272 mil tokens de entrada. A escrita em cache da OpenAI é cobrada só do GPT-5.6 em diante (1,25x por 30 min, 2,5x por 12 h). E a leitura de cache da Anthropic varia por modelo (0,1x, 0,05x ou 0,025x). Fontes: https://platform.claude.com/docs/en/models/haiku-5-5/overview e https://developers.openai.com/api/docs/pricing
- AI SDK v7 e o formato interno: mensagens de sistema dentro de `messages` são recusadas por padrão (`allowSystemInMessages`), então as instruções e o 'Contexto' vão em `instructions`, fora do histórico. A parte tool-result também leva `toolName`, não só toolCallId e output. Fonte: https://ai-sdk.dev/docs/migration-guides/migration-guide-7-0
- Privacidade na OpenAI: o provider do AI SDK usa a Responses API com `store: true` por padrão, ou seja, a conversa do lead fica guardada na OpenAI. Para não guardar, usar `store: false` com `include: ['reasoning.encrypted_content']`. Os itens de raciocínio precisam voltar junto com os resultados de tool. Decisão de LGPD para o Davi. Fonte: https://ai-sdk.dev/providers/ai-sdk-providers/openai
- Escolha forçada de tool (tool_choice) no AI SDK: em Sonnet 5.5, Opus 5.5 e Fable 5.1, o @ai-sdk/anthropic troca `required` ou uma tool nomeada por `auto` e só gera um aviso, sem erro. Ou seja, 'obrigar a chamar passar_para_humano' não funciona nesses modelos e precisa vir do prompt. Fonte: https://ai-sdk.dev/providers/ai-sdk-providers/anthropic
- Imagens no histórico: imagem em base64 é reenviada a cada passo e a cada rodada (custo e tamanho). Na Anthropic, o limite é 10 MB por imagem em base64 e 32 MB por requisição, e nos modelos 4.7 em diante uma imagem grande custa até 4.784 tokens. Falta definir se imagens antigas viram texto (descrição) depois da rodada. Fonte: https://platform.claude.com/docs/en/build-with-claude/vision
- Limites que faltaram: inicialização do Worker em 1 s (peso do AI SDK e das libs de provedor); na transcrição da OpenRouter, o provedor de origem desiste após 60 s por requisição; o Worker tem 128 MB de memória para o base64 do áudio.
- A página da Cloudflare citada prova o AI SDK dentro de um Worker por meio do AI Gateway (`createAI` do pacote `agents` com o binding env.AI). Não prova o uso direto de @ai-sdk/anthropic com uma chave colada dentro do Worker da Lovable. Isso precisa de um teste de build e de chamada real no ambiente da Lovable.
- Classificação de erros para os alertas da tela. Na Anthropic, o teto de gasto definido pela própria organização volta 400 (e não 429), o 402 é billing_error e o 429 de teto do nível vem sem retry-after. Na OpenRouter, 402 é sem crédito e 403 é moderação. A regra 'não repetir 400/401/402/403' está certa, mas a mensagem da tela deve ler error.type para explicar a causa.
- Em que formato o conector de WhatsApp (Evolution ou outro) entrega o áudio, e se dá para pedir mp3 ou wav. Isso resolveria o problema do OGG sem ffmpeg no Worker. Continua sem pesquisa.

---

## 5. Chave de API colada na tela

### Resumo

Dá para fazer com segurança, e o app nunca precisa devolver a chave ao navegador. Há dois caminhos que funcionam: o Supabase Vault (cofre de segredos do próprio banco; a extensão supabase_vault consta na lista suportada do Lovable Cloud, mas precisa ser ativada) e uma coluna cifrada com AES-GCM (cifra que também detecta adulteração) pelo servidor do app, com uma chave mestra guardada nos Secrets do Lovable. Os Secrets do Lovable não servem para guardar a chave colada: a documentação só prevê gravação pelo chat ou pela tela de configurações, nunca pelo app em execução. Num remix, nem os dados nem os segredos vão junto, então as chaves de IA não vazam para a cópia. Os pontos de risco são os logs do servidor, os logs do Postgres, as mensagens de erro e os backups diários, que guardam cerca de 14 dias.

### O que o código atual já mostra

/work/fresh-start/src/integrations/supabase/client.server.ts cria o supabaseAdmin com a chave service_role, que ignora as regras de acesso por linha (RLS). Ela vem de process.env['SUPABASE_SERVICE_ROLE_KEY']. Isso mostra que o servidor do app (o "server worker" dos Server logs do Lovable) recebe os Secrets por process.env. O próprio arquivo avisa que esse módulo só pode ser importado dentro de handlers do servidor ou de outros arquivos .server.ts: rotas e *.functions.ts vão para o pacote do navegador.

/work/fresh-start/src/integrations/supabase/auth-middleware.ts (requireSupabaseAuth) confere o token do usuário com getClaims e entrega ao handler o userId, as claims e um cliente Supabase com o token do usuário (com RLS). O middleware NÃO confere papel: saber se o usuário é admin é trabalho da função que salva a chave.

Os dois arquivos são gerados automaticamente ("Do not edit it directly"), então a lógica nova vai em arquivos próprios.

### 1. Onde guardar: as três opções

A) Supabase Vault (extensão supabase_vault)
- Disponibilidade: a página Database do Lovable põe supabase_vault na lista de extensões suportadas ("Encrypted secrets stored in the database"). Ela NÃO vem pré-instalada e precisa de CREATE EXTENSION. Já vêm instaladas plpgsql, pg_graphql, pg_stat_statements, pgcrypto, uuid-ossp e pgsodium. Extensões fora da lista são recusadas.
- Como funciona (doc do Supabase): vault.create_secret('valor', 'nome_unico', 'descricao') devolve o UUID; vault.update_secret(uuid, novo_valor, nome, descricao) troca o valor; delete from vault.secrets remove. A leitura é pela view vault.decrypted_secrets (coluna decrypted_secret), que decifra na hora da consulta. Em disco o valor fica sempre cifrado.
- A chave de cifragem não fica no banco: o Supabase guarda uma chave por projeto em outro sistema. A cifra tem assinatura que liga o valor à linha (não dá para copiar o valor cifrado para outra linha).
- Quem lê: a doc avisa que "anyone that has access to the view has access to decrypted secrets" e manda controlar os privilégios sobre vault.secrets e vault.decrypted_secrets. O padrão usado (fontes não oficiais: makerkit, tessl) tem duas funções SECURITY DEFINER (rodam com o poder de quem as criou): uma para gravar e outra para ler, com search_path = '' (lista de schemas vazia), REVOKE EXECUTE de public, anon e authenticated, e GRANT só para service_role. O servidor chama essas funções com supabaseAdmin. A doc do Supabase lembra que "Any role can call it by default, including anon".
- pgsodium em 2026: está "pending deprecation" (será descontinuado, ainda sem data). O Supabase diz "Vault doesn't depend on pgsodium and is not affected by this deprecation" e não recomenda TCE (cifragem transparente de coluna). Uma fonte não oficial (Pigsty) ainda lista pgsodium como dependência do supabase_vault. Não afeta aqui porque o Lovable já traz pgsodium instalado.

B) Coluna cifrada pelo servidor do app (AES-GCM com chave mestra nos Secrets)
- A chave mestra de 32 bytes fica num Secret do Lovable (ex.: AI_KEYS_MASTER_KEY; os prefixos SUPABASE_ e LOVABLE_ são reservados). O servidor lê por process.env dentro do handler.
- Os Workers da Cloudflare suportam AES-GCM em encrypt, decrypt e importKey, além de crypto.getRandomValues (doc da Cloudflare; o formato "raw" do importKey está marcado na tabela, mas não aparece citado no texto).
- Cada chave vira uma linha com ciphertext, iv (12 bytes aleatórios por gravação), versao_chave_mestra e last4. O dado associado (AAD, um texto que entra na assinatura sem ser cifrado) seria provider + id da linha, como no Vault. É envelope encryption simplificado (OWASP: "The data key, in turn, encrypts the secret"; "You should not store keys next to the secrets they encrypt").

C) Secrets do Lovable gravados pelo app
- Não serve. A doc só descreve gravar Secrets pelo chat do projeto, por More → Settings → Secrets ou por conector, sempre por quem edita o projeto no Lovable. Nenhuma API para o app criar ou trocar um Secret em execução está documentada ("não confirmado"; tratar como impossível). Mesmo que existisse, exigiria acesso de editor no Lovable, que o administrador da SDR não tem.

A mais simples seria uma coluna comum em texto puro, protegida só por RLS. Ela não serve: a chave apareceria legível no editor de tabelas do Lovable, no export do banco e nos backups diários.

### Comparação prática Vault x coluna cifrada

Vault: uma peça nova (extensão + 2 funções). Não pede nenhum Secret extra e funciona sozinho num remix. Ponto fraco: o valor em texto puro passa como parâmetro de SQL na chamada da função (pode aparecer em log do Postgres se o nível de log for aumentado). Quem tiver o editor SQL do Lovable (editor do projeto, como postgres) consegue fazer select em vault.decrypted_secrets e ler a chave.

Coluna cifrada no servidor: duas peças novas (o Secret da chave mestra e o código de cifra). O texto puro nunca chega ao banco nem ao log de SQL. O editor de tabelas e o export só mostram bytes cifrados, e a chave mestra é "write-only" no Lovable (não dá para ver de novo). Pontos fracos: cada remix precisa cadastrar a chave mestra à mão (Secrets manuais não vão no remix), e trocar a chave mestra obriga a recifrar tudo. Se a chave mestra se perder, as chaves de IA ficam ilegíveis e o admin precisa colar de novo, o que é aceitável.

Recomendação (decisão do Davi): Vault, se o remix tiver que funcionar sem nenhuma configuração manual. Coluna cifrada, se a prioridade for que nem os editores do projeto no Lovable nem o log de SQL vejam a chave. Nos dois casos, a decifragem só acontece no servidor, na hora de chamar o provedor.

### 2. Fluxo "só escrita" (a chave nunca volta ao navegador)

1. A tela tem o campo type=password, autocomplete=off e o seletor de provedor e modelo. Ao enviar, o campo é limpo e o valor não vai para estado global, cache de consultas nem localStorage.
2. Uma server function (createServerFn) com o middleware requireSupabaseAuth recebe { provider, apiKey, model } por HTTPS.
3. O servidor confere que userId tem papel admin, consultando a tabela de papéis com o cliente do usuário ou com o admin. A doc de segurança do Lovable diz que código com service role "bypasses RLS, so that code must check permissions itself".
4. O servidor valida a chave no provedor com uma leitura barata e um tempo limite:
- Anthropic: GET https://api.anthropic.com/v1/models (o exemplo da doc atual usa o cabeçalho anthropic-version e Authorization: Bearer).
- OpenAI: GET https://api.openai.com/v1/models com Authorization: Bearer.
- OpenRouter: GET https://openrouter.ai/api/v1/key, que devolve label, limit, limit_remaining e usage, úteis para mostrar o crédito.
- As mesmas chamadas preenchem a lista de modelos da tela.
5. Se a chave for válida, o servidor cifra e grava (Vault ou coluna) e atualiza uma tabela pública de status, sem segredo: provider, model, last4, status ('ativa', 'invalida', 'removida'), validado_em, atualizado_por.
6. A resposta para a tela leva só { provider, last4, status, validado_em }. Erro do provedor vira código genérico ('chave_invalida', 'sem_credito', 'provedor_fora'), sem repassar o corpo da resposta.
7. Na hora de responder ao lead, o servidor (worker de mensagens) decifra, usa a chave na chamada e descarta. A chave nunca entra no prompt, no histórico nem no resultado de ferramentas do modelo.

### 3. Quem pode trocar, auditoria, troca e remoção

- Papel: guardar os papéis numa tabela separada (ex.: user_roles), nunca no perfil que o próprio usuário edita. A checagem fica numa função SECURITY DEFINER do tipo has_role(uid, 'admin'), que é o padrão comum do Supabase e do Lovable (não achei isso na doc do Lovable consultada: "não confirmado" como recomendação oficial).
- RLS: a tabela de status pode ser lida só por admin. Nenhuma política de insert, update ou delete para authenticated: gravar só pela server function com service role. No Vault, a função de leitura não tem GRANT para authenticated; na coluna cifrada, nenhuma política de select expõe ciphertext ao cliente.
- Auditoria (OWASP 2.6: quem, quando, o quê): tabela ai_key_audit com ator, data e hora, provedor, ação (cadastrou, trocou, removeu, validação falhou, decifrou para uso, este último opcional e agregado), last4 e resultado. Inserção só pelo servidor, sem update nem delete (OWASP pede log protegido contra alteração).
- Troca: substituir no mesmo registro (vault.update_secret ou novo ciphertext com novo iv), registrar na auditoria e orientar o admin a revogar a chave antiga no painel do provedor.
- Remoção: apagar de vault.secrets ou zerar a coluna, marcar status 'removida' e desligar a resposta automática daquele motor (cair para humano). Lembrar que a chave continua nos backups por cerca de 14 dias, por isso revogar no provedor é obrigatório.

### 4. Riscos de vazamento e como evitar

- Logs do servidor: o Lovable mostra "Server logs" do worker. Nunca fazer console.log do corpo da requisição, dos cabeçalhos do fetch ao provedor nem do objeto de erro inteiro. Logar só provider, status HTTP e código de erro. Ler process.env dentro do handler (doc do TanStack: ler no escopo do módulo pode embutir o segredo no pacote do navegador).
- Logs do Postgres: no Supabase o papel postgres usa log_statement = 'ddl' por padrão (só CREATE, ALTER e DROP); o padrão dos outros papéis não foi confirmado. A doc de logging do Supabase avisa que "recorded statements and messages can contain sensitive values". Com o Vault, o valor vai como parâmetro da função: não ligar pgaudit nem log_statement mais alto nessas funções. Com a coluna cifrada, esse risco não existe.
- Mensagens de erro: não repassar o corpo de erro do provedor para a tela nem para o log. Mensagens de validação (zod) não podem ecoar o valor recebido. Erros do banco: tratar e trocar por mensagem genérica.
- Backups e export: o Lovable faz 1 backup por dia e guarda cerca de 14. O export é um arquivo PostgreSQL comprimido (pg_restore) com o banco inteiro, que fica no Storage do projeto e pode ser gerado por quem gerencia as configurações. Com Vault ou coluna cifrada, o export só tem texto cifrado.
- Navegador: a server function nunca devolve a chave. A lista de modelos é buscada pelo servidor.
- Modelo de IA: as ferramentas da SDR (atualizar contato, mover etapa etc.) não podem ter acesso às tabelas de configuração nem de chave. Isso evita que uma injeção de instrução na mensagem do lead faça o modelo ler a chave.

### 5. Remix e backup ou export

- Remix (doc do Lovable): "Database data" não vai, só a estrutura ("tables and schema, not the records in them"). Secrets adicionados à mão não vão ("Manually added secrets are not copied over"), e os gerados pelo Lovable são recriados. Também ficam para trás os usuários do app e os colaboradores.
- Consequência: as chaves de IA não vão para o remix. Com o Vault, os registros de vault.secrets também são dados e não devem ir (inferência: a doc não cita o Vault). A migration com CREATE EXTENSION e as funções vai junto, como estrutura. Com a coluna cifrada, a chave mestra não vai: cada remix cadastra a sua, e o app deve mostrar um aviso claro quando ela faltar.
- Backup e restauração no mesmo projeto (Supabase): a cifra do Vault é preservada e a chave do projeto continua a mesma. Ao restaurar um export em outro projeto, o Vault não consegue decifrar, a menos que a chave raiz seja copiada pela Management API (endpoint pgsodium). Não está confirmado que o Lovable Cloud dá acesso a essa API. Na prática, depois de migrar, o admin cola as chaves de novo.
- Export do Lovable: inclui contas de usuário e hashes de senha. Não inclui storage, código das edge functions, Secrets nem chaves de API do projeto. Por isso, com a coluna cifrada, o export sozinho é inútil para ler as chaves.

### Opções comparadas

- Supabase Vault (supabase_vault): prós: a chave de cifragem fica fora do banco e é gerida pelo Supabase, os backups mantêm a cifra, uma peça só, funciona num remix sem configuração e é a recomendação oficial no lugar do pgsodium. Contras: o texto puro passa como parâmetro de SQL (risco se o log do Postgres ou o pgaudit for ligado), editores do projeto com o editor SQL conseguem ler vault.decrypted_secrets e precisa ativar a extensão e escrever 2 funções SECURITY DEFINER com REVOKE e GRANT certos. Custo: incluído no projeto (preço não confirmado para o Lovable Cloud).
- Coluna cifrada pelo servidor (AES-GCM com Web Crypto e chave mestra nos Secrets do Lovable): prós: o texto puro nunca chega ao banco nem aos logs de SQL, o editor de tabelas e o export só mostram bytes cifrados e a chave mestra não pode ser vista de novo no Lovable. Contras: duas peças novas (Secret e código de cifra), cada remix cadastra a chave mestra à mão, trocar a chave mestra obriga a recifrar tudo e perder a chave mestra obriga a colar as chaves de IA de novo. Custo: zero além do código.
- Secrets do Lovable gravados pelo app: prós: seria o cofre nativo. Contras: não existe API documentada para o app gravar Secrets em execução, só editores no Lovable gravam (pelo chat ou pelas configurações) e o admin da SDR não teria como colar a chave na tela. Descartado.
- Coluna em texto puro com RLS (a mais simples): prós: trivial. Contras: a chave fica legível no editor de tabelas, no export e nos backups diários. Descartada.

### Riscos

- Vazamento pelos Server logs do worker se o corpo da requisição, os cabeçalhos do fetch ao provedor ou objetos de erro forem logados inteiros.
- Com o Vault, o valor em texto puro aparece nos logs do Postgres se alguém subir o log_statement ou ligar o pgaudit para o papel que chama a função.
- Editores do projeto no Lovable podem ler a chave pelo editor SQL (no Vault) ou mudar o código para decifrar e logar (nos dois casos). O controle real é quem é editor do projeto.
- Backups diários guardam a chave cifrada por cerca de 14 dias depois da remoção. Sem revogar no provedor, uma restauração traz a chave antiga de volta.
- Função SECURITY DEFINER sem REVOKE de public, anon e authenticated deixa qualquer pessoa (até sem login) chamar a leitura da chave.
- Server function de admin que usa supabaseAdmin sem conferir o papel deixa qualquer usuário logado trocar a chave (o service role ignora o RLS).
- Erros do provedor ou da validação ecoando a chave (ou parte dela) para a tela ou o log.
- Injeção de instrução vinda do lead: se alguma ferramenta da IA puder ler tabelas de configuração, o modelo pode ser induzido a expor a chave.
- Coluna cifrada: perder a chave mestra (ou ela faltar num remix) deixa o motor sem chave. Reusar o mesmo iv quebra o AES-GCM.

### Incertezas da pesquisa

- Não confirmado: se existe alguma API para o app gravar Secrets do Lovable em execução. A doc só descreve o chat, as configurações e os conectores.
- Não confirmado: o valor padrão de log_statement para os papéis authenticator e service_role (a doc só fala do postgres = ddl), nem se parâmetros de chamadas RPC aparecem no log do Postgres do Lovable Cloud.
- Não confirmado: quais permissões padrão o Lovable Cloud dá no schema vault depois do CREATE EXTENSION, e se o editor SQL do Lovable roda como postgres (provável, mas não documentado).
- Não confirmado: se o Lovable Cloud dá acesso à Management API do Supabase (endpoint pgsodium da chave raiz) para decifrar o Vault depois de restaurar um export em outro projeto.
- Inferência, não documentada: num remix, as linhas de vault.secrets não são copiadas, porque a doc do Lovable diz que só a estrutura vai, mas não cita o Vault.
- Não confirmado na doc do Lovable: que os Secrets chegam ao servidor TanStack por process.env. A doc fala em "Edge Functions and server-side integrations". O código gerado (client.server.ts lendo SUPABASE_SERVICE_ROLE_KEY) indica que sim, mas um Secret customizado deve ser testado.
- O exemplo atual da Anthropic para GET /v1/models usa Authorization: Bearer. Nesta leitura não confirmei se o cabeçalho x-api-key continua documentado como alternativa.
- Não confirmado: se a resposta 401 da OpenAI ainda traz parte da chave na mensagem de erro (comportamento conhecido de antes). Por isso a recomendação de nunca repassar o corpo do erro.
- A doc do Lovable consultada não traz recomendação oficial de tabela de papéis ou has_role: o padrão vem do Supabase e da comunidade.

### Fontes

- [Supabase Docs: Vault](https://supabase.com/docs/guides/database/vault)
- [Supabase Docs: pgsodium (pending deprecation)](https://supabase.com/docs/guides/database/extensions/pgsodium)
- [Supabase Docs: Database Functions (security definer, revoke execute)](https://supabase.com/docs/guides/database/functions)
- [Supabase Docs: Configure logging](https://supabase.com/docs/guides/observability/configure-logging)
- [Supabase Troubleshooting: Identifying Dashboard SQL Editor Activity by User (log_statement padrão ddl)](https://supabase.com/docs/guides/troubleshooting/tracking-postgres-role-activity-to-specific-dashboard-users-8d3715)
- [Lovable Docs: Secrets](https://docs.lovable.dev/features/secrets.md)
- [Lovable Docs: Cloud](https://docs.lovable.dev/features/cloud)
- [Lovable Docs: Database (extensões suportadas)](https://docs.lovable.dev/features/database.md)
- [Lovable Docs: Database backups e export](https://docs.lovable.dev/features/database-backups.md)
- [Lovable Docs: Remix](https://docs.lovable.dev/features/projects/remix.md)
- [Lovable Docs: Logs](https://docs.lovable.dev/features/logs.md)
- [Lovable Docs: Database access (RLS)](https://docs.lovable.dev/features/database-access.md)
- [Lovable Docs: Security best practices](https://docs.lovable.dev/tips-tricks/security-best-practices.md)
- [OWASP Secrets Management Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html)
- [Cloudflare Workers: Web Crypto](https://developers.cloudflare.com/workers/runtime-apis/web-crypto/)
- [TanStack Start: Environment Variables](https://tanstack.com/start/latest/docs/framework/react/guide/environment-variables)
- [Claude API: List Models (GET /v1/models)](https://platform.claude.com/docs/en/api/models-list)
- [OpenAI API Reference: List models](https://developers.openai.com/api/reference/resources/models/methods/list)
- [OpenRouter: Limits (GET /api/v1/key)](https://openrouter.ai/docs/api-reference/limits)
- [Makerkit: Supabase Vault tutorial (padrão SECURITY DEFINER só para service_role)](https://makerkit.dev/blog/tutorials/supabase-vault) (não oficial)
- [Pigsty: supabase_vault (lista pgsodium como dependência)](https://pigsty.io/ext/e/supabase_vault/) (não oficial)

### Conferência

**Veredito.** Sim, a pesquisa é confiável. Quase tudo bate com a documentação oficial atual: Vault, pgsodium, funções SECURITY DEFINER, Secrets e Remix do Lovable, backups e export, AES-GCM na Cloudflare e o código gerado do projeto. Há dois erros pequenos, os dois sobre o OpenRouter, e faltam pontos que importam: o cabeçalho de workspace da Anthropic, o registro automático de erros que já vem no projeto, e o que fazer quando uma chave vence ou é revogada com o app em uso.

**Corrigido pela conferência** (vale sobre o texto da pesquisa):

- **Pesquisa dizia:** "As mesmas chamadas preenchem a lista de modelos da tela" (o GET /api/v1/key do OpenRouter serviria também para listar os modelos).
  **Correção:** No OpenRouter, o /api/v1/key só devolve dados da chave (label, limit, limit_remaining, usage, is_free_tier etc.), sem nenhum modelo. A lista de modelos vem de GET https://openrouter.ai/api/v1/models, que aceita o filtro supported_parameters=tools para mostrar só os modelos que usam ferramentas. Isso é útil para a SDR. Na Anthropic e na OpenAI, o próprio GET /v1/models valida a chave e lista os modelos ao mesmo tempo, então ali a afirmação vale.
  **Fonte:** https://openrouter.ai/docs/api/api-reference/models/get-models ; https://openrouter.ai/docs/api-reference/limits
- **Pesquisa dizia:** O GET /api/v1/key do OpenRouter devolve limit, limit_remaining e usage, "úteis para mostrar o crédito".
  **Correção:** limit e limit_remaining são o teto de gasto DAQUELA chave ("Credit limit for the key, or null if unlimited" e "Remaining credits for the key, or null if unlimited"), não o saldo da conta. Uma chave sem teto devolve null. O saldo da conta fica em GET /api/v1/credits, que exige uma chave de gestão (Management key): uma chave comum recebe 403. A tela só pode mostrar "limite restante desta chave" quando existir; o saldo real da conta não aparece.
  **Fonte:** https://openrouter.ai/docs/api-reference/limits ; https://openrouter.ai/docs/api/api-reference/credits/get-credits

**Não confirmado:**

- Que a cifra do vault.secrets ligue o valor à linha por padrão. A doc do Vault diz apenas que dá para incluir outras colunas da linha na assinatura (dado associado, um texto que entra na assinatura sem ser cifrado) e que a troca de linha é detectada "assuming a unique column is included in the associated data". Ela não diz que o vault.secrets faz isso por padrão (https://supabase.com/docs/guides/database/vault).
- Que o formato "raw" do importKey esteja marcado para AES-GCM na doc da Cloudflare. A tabela só marca importKey, sem formato, e "raw" só aparece numa nota sobre NODE-ED25519. O Web Crypto padrão aceita "raw" para AES, mas a página da Cloudflare não confirma (https://developers.cloudflare.com/workers/runtime-apis/web-crypto/).
- A citação "Manually added secrets are not copied over" vem da página de Secrets, não da de Remix. A página de Remix só diz que os segredos não vão e que é preciso cadastrar de novo as credenciais externas. O conteúdo está certo; só a fonte citada está trocada.
- Os privilégios padrão de vault.decrypted_secrets e de vault.secrets depois do CREATE EXTENSION no Lovable Cloud. Nem a doc do Supabase nem a do Lovable trazem a lista de permissões; é preciso conferir no banco com information_schema.role_table_grants.
- Com qual papel do banco rodam o editor SQL e a tela Database do Lovable. A doc do Supabase diz que o painel do Supabase roda como postgres; a do Lovable não diz.
- Se o GET /api/v1/key do OpenRouter aceita uma chave de gestão (Management key). Essa chave não consegue gerar respostas ("cannot be used to make API calls to OpenRouter's completion endpoints"), então a validação poderia aprovar uma chave que não serve para a SDR. A página de limites também não diz qual código volta para chave inválida.
- Se a mensagem 401 da OpenAI ainda mostra parte da chave. A página de códigos de erro lista "Incorrect API key provided" sem dizer o que vai no texto.
- Se, no Lovable Cloud, os parâmetros de uma chamada RPC (como o valor passado a vault.create_secret) aparecem nos logs do PostgreSQL quando a chamada dá erro. A doc de logging do Supabase só avisa que "recorded statements and messages can contain sensitive values" e não dá o padrão de log_statement dos papéis authenticator e service_role.
- Que um Secret cadastrado à mão chegue ao servidor TanStack por process.env. A doc de Secrets só mostra Deno.env.get em Edge Functions. O código gerado lê SUPABASE_* por process.env, e o vite.config.ts confirma que o build usa nitro com Cloudflare como alvo padrão. A doc do TanStack diz que nos Workers as variáveis chegam na hora da requisição e que o caminho canônico é o binding do cloudflare:workers. Falta testar com um Secret próprio.

**Lacunas que importam para o desenho:**

- Anthropic, cabeçalho de workspace (a pesquisa não cita): uma chave que não está presa a um workspace exige o cabeçalho anthropic-workspace-id em TODA requisição. Sem ele, a API devolve 400 invalid_request_error ("This API key is not scoped to a workspace..."). Assim, a validação por GET /v1/models pode marcar como inválida uma chave boa, e as respostas aos leads falhariam. Decisão de tela: pedir um campo opcional "ID do workspace" (wrkspc_...) ou orientar o admin a criar a chave presa a um workspace (https://platform.claude.com/docs/en/manage-claude/authentication).
- Anthropic, cabeçalhos: a pesquisa deixou em aberto se x-api-key ainda vale. A doc atual diz que o padrão é Authorization: Bearer e que x-api-key é "Legacy fallback..., still supported". O anthropic-version é obrigatório (exemplo atual: 2026-10-21) (https://platform.claude.com/docs/en/api/overview).
- Chave que vence ou para de funcionar com o app em uso: na Anthropic, a chave pode ter validade de 3 horas, 1, 7 ou 30 dias, prazo próprio ou nunca vencer, e depois dá 401. Uma chave pessoal para de funcionar quando a pessoa sai da organização; a doc recomenda chave de conta de serviço (service account) para uso automático. Falta definir o que a SDR faz ao receber 401, 402 ou 429 no meio de uma conversa: marcar o status como 'invalida' ou 'sem_credito', passar para humano e avisar o admin. A pesquisa só trata da validação na hora de salvar.
- Registro automático de erros que já vem no projeto: /work/fresh-start/src/lib/error-capture.ts troca o console.error do servidor inteiro e expande todo Error com mensagem, pilha e a cadeia de causas (até 5 níveis e 8.000 caracteres), inclusive o log interno do h3 para erros não tratados. /work/fresh-start/src/server.ts faz console.error de qualquer erro não capturado. Não basta "não fazer console.log do erro": qualquer throw não tratado cuja mensagem ou causa leve a chave ou o corpo da resposta do provedor vai parar nos Server logs. A função que salva e a que chama o provedor precisam capturar o erro e lançar outro, limpo. Também é provável (inferência, não conferi na doc) que o TanStack envie a mensagem de erro da server function ao navegador.
- Quem mais consegue ler o Vault: a doc do Lovable mostra que dá para rodar SQL pelo chat do projeto, pelo editor SQL e pela API ou servidor MCP do Lovable. Portanto, quem tem token da API ou MCP do Lovable naquele workspace, ou o próprio agente do Lovable quando alguém pede, consegue fazer select em vault.decrypted_secrets. Isso amplia o grupo de "editores do projeto" que a pesquisa cita (https://docs.lovable.dev/features/database.md).
- Edge Function em vez de server function: os logs "Function edge logs" do Lovable guardam "request and response data". Se o salvamento da chave for feito por uma Edge Function do Supabase em vez de createServerFn, o corpo com a chave pode ficar no log. A recomendação deveria fixar a server function (https://docs.lovable.dev/features/logs.md).
- Limites da validação por GET /v1/models: (a) na OpenAI, uma chave restrita pode ter a permissão de Models desligada e ainda assim gerar respostas, ou o contrário; o caso é relatado pela comunidade, e o artigo oficial só diz que as permissões são escolhidas por recurso (https://help.openai.com/en/articles/8867743). (b) A validação não detecta falta de crédito: a OpenAI só devolve 429 credit_balance_exhausted ao gerar uma resposta. (c) A OpenAI tem o erro "401 - IP not authorized" para projetos com lista de IPs permitidos, e os Workers da Cloudflare não têm IP de saída fixo (inferência) (https://developers.openai.com/api/docs/guides/error-codes).
- A lista de modelos precisa de filtro para a SDR: a da OpenAI traz todo tipo de modelo (tem id, created, owned_by e shutdown_date, mas nenhum campo de capacidade). A da Anthropic traz capabilities (image_input, structured_outputs etc.) e lifecycle (active, deprecated, retired). A do OpenRouter traz supported_parameters e architecture.input_modalities. Falta definir como esconder modelos sem ferramentas ou sem imagem e como avisar quando um modelo salvo for descontinuado (retires_at na Anthropic, shutdown_date na OpenAI).
- No Vault, o nome do segredo é único ("optional unique name"). Salvar pela segunda vez com create_secret e o mesmo nome dá erro, e esse erro pode carregar a instrução que contém a chave. A função de gravar precisa decidir entre criar e atualizar (update_secret) antes de chamar.

---
