# Spec: a voz da Nina (chave da ElevenLabs)

Pedido do Davi em 02/11/2026: depois do despertar e antes da Conversa, a Nina diz que ainda não fala nem escuta áudios. Em seguida abre uma tela igual à do Cérebro, onde a pessoa cola a chave de API da ElevenLabs. Os mapas dos leitores, com arquivo e linha, estão no scratchpad da sessão b1608ed0 (`mapa-voz/*.md`).

## 1. Decisões

**Do Davi (o "ok" às 4 recomendações):**
- D1. Nesta entrega a chave só é conferida e guardada cifrada. A Nina usar a chave para ouvir e responder em áudio é a feature seguinte.
  - Isso muda duas decisões registradas: "Fora: voz da Nina" (`docs/spec-banco-nina.md`) e "removerChaveIA só aceita transcricao" (`docs/spec-ligar-telas-banco.md`).
- D2. Dá para pular, com um "Fazer depois" discreto. Sem chave, os áudios seguem a regra de hoje.
- D3. A Configuração ganha o cartão "Voz", no estilo do "Escuta de áudio", com o estado, Trocar e Remover.
- D4. A frase fica no despertar, com o botão "Configurar a ElevenLabs", e a barra ganha "Voz" entre "Nina" e "Conversa".
  - Com o cérebro da OpenAI, a frase vira "Já consigo escutar áudios, mas ainda não consigo falar. Vamos configurar a chave da ElevenLabs agora."

**Premissas (técnicas):**
- P1. **Banco.** A chave fica na `ia_chaves`, numa linha `finalidade = 'voz'`, `provedor = 'elevenlabs'`, com `modelo = ''`.
  - O modelo vazio quer dizer "ainda não escolhido". A transcrição já trata `modelo` vazio assim. A voz e o modelo de fala se escolhem na feature de uso.
  - Os enums ganham valores numa migration só para isso. Depois vêm os checks (P10).
- P2. **Conferência da chave.** É feita por `GET https://api.elevenlabs.io/v1/user`, com o cabeçalho `xi-api-key`. É grátis e precisa do acesso User da chave.
  - Respostas: 2xx mostra o crédito em `subscription`. 401 com `detail.status` `invalid_api_key` quer dizer chave inválida. 401 `missing_permissions` quer dizer sem permissão. 403 vem de um bloqueio da chave.
  - Text to Speech e Speech to Text não se conferem sem gastar. Por isso a tela diz quais acessos ligar.
  - Só o endereço padrão: contas com residência de dados (Enterprise) ficam fora.
- P3. A validação mora em `src/features/servidor/chave-elevenlabs.ts`, no molde de `validarGroq`. O `salvarChaveIA`, o `revalidarChaveIA` e o `removerChaveIA` de hoje são reaproveitados, sem função de servidor nova.
- P4. **A etapa `voz` do onboarding.**
  - Entra em `ETAPAS` entre `despertar` e `conversa`. O estado da aba ganha `voz: { ultimos4, pulou }`.
  - A etapa nunca entra no `falta` do `juntarComGravado`: quem abre uma aba nova sem Contexto volta ao despertar e passa pela Voz de novo.
- P5. **Despertar.**
  - Sem chave de voz: frase de D4, botão "Configurar a ElevenLabs", e a Nina voa até o topo do cartão da Voz, que nasce dela (a entrada `nascendo` da etapa WhatsApp).
  - Com chave de voz (quem voltou): subtítulo e botão de hoje, e vai direto para a Conversa (`irPara("conversa")`).
  - O clique duplo não avança duas vezes.
- P6. **Voz → Conversa.**
  - No "Próximo", a Nina aparece sobre o check (`pousar` em `val-disco`) e 240 ms depois a etapa avança. A Conversa a leva ao avatar, como hoje.
  - "Fazer depois" e o movimento reduzido avançam sem voo.
- P7. **Marca na barra.** Durante a Voz, fora da validação e da chegada, a barra mostra a marca "Nina · online", como no WhatsApp e no Cérebro.
- P8. **Cérebro.** Sai o aviso "Para entender áudios, conecte uma chave de transcrição depois em Configuração." e o campo `semAudio`.
- P9. **Cartão Voz na Configuração.**
  - Fica entre "Escuta de áudio" e "Ritmo". Usa o fluxo de um provedor só (como o tipo `chave` do `Fluxo`).
  - Fica fora do fio da Saúde e do "Conferir tudo", porque a mensageria ainda não usa a voz.
- P10. **Checks no banco**, como o da Groq: `elevenlabs` só em `voz`, e `voz` só com `elevenlabs`. A comparação é como texto (`::text`), para não depender da ordem das migrations.
- P11. **Logo.** É o símbolo oficial da ElevenLabs (`elevenlabs-symbol.svg`, do kit de elevenlabs.io/brand), salvo em `public/logos/elevenlabs-icone.svg` e na constante `LOGO.elevenlabs`.
- P12. **A barra com 7 passos.** Abaixo de 440 px o passo atual fica só com o número. Abaixo de 375 px a lista fica sem espaço entre os passos. Os toques continuam com 44 px.

**Fora:**
- a Nina falar e ouvir com a chave;
- a escolha da voz;
- os preços da ElevenLabs;
- a voz no fio da Saúde;
- residência de dados;
- divergência antiga, não mexer: o OpenRouter transcreve na mensageria, mas o onboarding o tratava como "sem áudio".

## 2. Contratos

**Banco.** São duas migrations, nesta ordem, pelo agente do Lovable.

A:
```sql
alter type public.ia_provedor add value if not exists 'elevenlabs';
alter type public.ia_finalidade add value if not exists 'voz';
```

B:
```sql
-- Compara como texto para não usar o valor novo do enum: roda na mesma transação da A, ou antes dela.
alter table public.ia_chaves
  add constraint ia_chaves_elevenlabs_so_voz check (provedor::text <> 'elevenlabs' or finalidade::text = 'voz'),
  add constraint ia_chaves_voz_so_elevenlabs check (finalidade::text <> 'voz' or provedor::text = 'elevenlabs');
```

O que não muda: RLS, grants, gatilhos e funções.

Para desfazer a B: `alter table public.ia_chaves drop constraint if exists ia_chaves_elevenlabs_so_voz, drop constraint if exists ia_chaves_voz_so_elevenlabs;`.
- O desfazer também vai como migration nova pelo agente do Lovable, com OK do Davi, nunca por SQL direto.
- Ele não apaga a linha `voz`, se ela existir: essa linha sai pela tela, em "Remover a chave de voz".
- Os valores de enum não têm volta simples, mas sem uso não fazem mal.

Conferência depois do apply (SELECT puro, uma instrução cada; os textos estão em `scratchpad/lovable-voz-mensagem.md`):
- `pg_enum`: `ia_finalidade` termina em `voz` e `ia_provedor` termina em `elevenlabs`.
- `pg_constraint` da `ia_chaves`: 5 checks, todos com `convalidated = true`.
- O arquivo novo em `drizzle/migrations/` mantém o `::text`.

**Servidor** (`src/features/servidor/chave-elevenlabs.ts`):
```ts
export const ELEVENLABS_USUARIO = "https://api.elevenlabs.io/v1/user";
export type ErroChaveVoz = "chave_invalida" | "sem_permissao" | "sem_credito" | "provedor_fora" | "tempo_esgotado";
export type FalhaVoz = { ok: false; erro: ErroChaveVoz; mensagem: string };
export async function validarChaveElevenLabs(chave: string, opcoes?: OpcoesValidacao): Promise<FalhaVoz | null>; // null = aceita
```

Regras de `validarChaveElevenLabs`, sobre a resposta da ElevenLabs:

| Situação | Resultado |
|---|---|
| Chave vazia | `chave_invalida`, sem chamar a ElevenLabs |
| 2xx com `character_limit − character_count ≤ 0` e sem extensão | `sem_credito`. Sem extensão quer dizer `max_credit_limit_extension === 0` ou, sem esse campo, `can_extend_character_limit === false`. Campos ausentes aceitam a chave. |
| 401 com `detail.status` contendo `permission` | `sem_permissao` |
| 401 com `detail.status` contendo `quota` | `sem_credito` |
| Outro 401 | `chave_invalida` |
| 403 | `sem_permissao` |
| 429 e outros status | `provedor_fora` |
| Tempo esgotado | `tempo_esgotado` |
| Falha de rede | `provedor_fora` |

A chave vai com `pedir(..., [chave])` e `blindar`, e nunca volta no resultado.

As mensagens são fixas, em pt-BR. A primeira frase vira o título:
- "A ElevenLabs não reconheceu a chave. Confira se copiou a chave inteira e se ela ainda está ativa na ElevenLabs."
- "A chave existe, mas não tem os acessos que a Nina usa. Na ElevenLabs, edite a chave e ligue User, Text to Speech, Speech to Text e Voices."
- "A ElevenLabs recusou o acesso desta chave. Confira as permissões e a lista de endereços de IP da chave na ElevenLabs."
- "A conta da ElevenLabs está sem créditos. Recarregue a conta ou cole a chave de outra conta."
- As de muitas chamadas, fora do ar, sem rede e tempo seguem o `msgGroq`, trocando "Groq" por "ElevenLabs".

**`configuracao.server.ts`, `configuracao.functions.ts` e `acoes.server.ts`:**
- `FinalidadeIA` e `FINALIDADES` ganham `"voz"`. `ProvedorChave` e `PROVEDORES` ganham `"elevenlabs"`.
- `validarChave`: `elevenlabs` vai para `validarChaveElevenLabs`, antes da queda final.
- `salvarChaveIALogica`: elevenlabs fora de `voz`, ou outro provedor em `voz`, dá `provedor_nao_permitido`, com mensagem fixa e sem fetch.
- `removerChaveIALogica` aceita `transcricao` e `voz`. Só `resposta` dá `nao_permitido`.
- `listarModelosDaChaveLogica` e `trocarModeloIALogica` com `voz` dão `provedor_nao_permitido`.

**Front, dados:**
- `GravadoOnboarding.voz: { ultimos4: string } | null` e `NADA_GRAVADO.voz = null`.
- `vozGravada(chaves)` pega a linha `voz` + `elevenlabs` + `ativa`, com `ultimos4` não vazio, e não exige `modelo`.
- `AcoesConfiguracao.removerChaveVoz(): Promise<ResultadoConfiguracao>`: no banco é `removerChaveIA({ finalidade: "voz" })`; no exemplo, `trocarChaveIA("voz", null)`.
- `modelosCurados` e `conferirChaveNova` tratam `elevenlabs` como a `groq` (sem lista).

**Front, onboarding:**
- `Etapa`/`ETAPAS` com `"voz"`. `EscolhasVoz { ultimos4: string | null; pulou: boolean }`. `definirVoz(Partial<EscolhasVoz>)`.
- `sanearEstado` guarda só os 4 últimos e `pulou === true`.
- `juntarComGravado` faz `voz = g.voz ? { ultimos4: g.voz.ultimos4, pulou: false } : { ultimos4: null, pulou: aba.voz.pulou }`.
- `ROTULO_DA_ETAPA.voz = "Voz"` e `EtapaVoz` em `src/features/onboarding/voz/`.
- `PainelCab.aoVoltar` fica opcional: sem ele, não há botão.

**Textos da EtapaVoz:**

| Peça | Texto |
|---|---|
| Olho | "A voz da Nina" |
| Título | "Conecte a ElevenLabs" |
| Subtítulo | "Com ela, a Nina escuta os áudios dos leads e responde por áudio. Dá para trocar depois na Configuração." |
| Linha do resumo | "Cérebro · Conectado via <motor>", com "Alterar" → `irPara("cerebro")` |
| Campo | `chave-elevenlabs`, rótulo "Chave de API da ElevenLabs", senha com Mostrar e a dica do cadeado |
| Ajuda | "Na ElevenLabs, crie a chave em Developers → API Keys e ligue os acessos User, Text to Speech, Speech to Text e Voices (leitura)." |
| Botões | "Validar chave" (a partir de 8 caracteres) e "Fazer depois" (discreto) |
| Passos | "Falando com a ElevenLabs", "Conferindo a chave", "Conferindo os créditos da conta" |
| Ok | "Chave aceita", "A voz da Nina está conectada.", "chave terminada em XXXX", "Próximo" e "Trocar chave" |

O salvamento é `salvarChaveIA({ finalidade: "voz", provedor: "elevenlabs", modelo: "", chave })`, pela camada de dados.

**Textos do cartão Voz** (`cfg-card-voz`, `cfg-h-voz` e `cfg-m-voz`):
- Meta: "Voz da Nina".
- Títulos: "Não configurada", "Conectada, com a ElevenLabs" ou "Com a ElevenLabs" (quando o status não é ativa).
- Estado: "Sem chave" (atenção) ou o `NOME_SITUACAO_C`.
- Sem chave:
  - título "A Nina ainda não tem voz";
  - apoio "Com a ElevenLabs, a Nina escuta os áudios dos leads e responde por áudio. Cole uma chave para deixar tudo pronto.";
  - botão "Conectar a ElevenLabs" (`cfg-conectar-voz`).
- Com chave: as linhas "Chave terminada em …" e "Última validação", e os botões "Remover a chave de voz" (`cfg-remover-voz`) e "Trocar a chave de voz" (`cfg-trocar-voz`).
- Diálogo: "Remover a chave de voz?", "A chave da ElevenLabs sai da Nina. Dá para conectar de novo quando quiser.", botão "Remover".
- Fluxo `voz`:
  - título "Conectar a ElevenLabs" ou "Trocar a chave da ElevenLabs";
  - campo "Chave da ElevenLabs";
  - os mesmos passos e a mesma ajuda do onboarding;
  - ok "A voz da Nina está conectada.";
  - aviso "Voz conectada.".

## 3. Tasks

| Task | Tipo | Arquivos | Aceite (o agente roda e dá sim/não) |
|---|---|---|---|
| F1 | Fundação (banco) | SQL acima, aplicado pela sessão principal | Revisor: as duas migrations só acrescentam e nenhuma linha atual viola os checks. Depois do apply, um SELECT confere os enums e os 2 checks, e o types.ts tem os valores novos. |
| F2 | Fundação | `src/features/servidor/chave-elevenlabs.ts` e `src/test/v1-chave-elevenlabs.test.ts` | Os testes cobrem cada linha das regras: URL, `GET`, cabeçalho `xi-api-key` com a chave aparada e sem `Authorization`; 200 ok; sem crédito; extensão "unlimited"; 401 inválida e 401 sem permissão; 403; 429; 500; tempo; rede; e a chave nunca aparece no `JSON.stringify` do resultado, nem quando o corpo a ecoa. Com tsc 0. |
| F3 | Fundação | `onboarding/estado.ts`, `Onboarding.tsx` (rótulo, componente, marca P7), `voz/index.ts` e o rascunho de `voz/EtapaVoz.tsx`, `plataforma/dados/onboarding.ts` (campo `voz`, `useGravadoBanco` com `voz: null` até o F1); testes `c1-onboarding-casca`, `f3-esqueletos`, `f3-onboarding-estado`, `c8-onboarding-banco` | Trilha com 7 itens ("Passo 4 de 7, Voz"). Na sequência, `voz` vem depois de `despertar`. Uma aba na voz continua na voz. Uma aba nova sem Contexto abre no despertar. `g.voz` preenche `estado.voz`. `sanearEstado` corta para 4 caracteres e descarta um `pulou` que não seja `true`. A marca aparece na Voz. Com tsc 0 e a suíte inteira verde. |
| B | Fundação (sessão principal, depois do types.ts) | as uniões e listas da P3; os 9 erros de compilação (`responder.server.ts:497`, `acoes.server.ts:348/464/475/506`, `dados/configuracao.ts:149-153/260/336`); `vozGravada`; `removerChaveVoz` | tsc 0 e suíte verde. |
| C1 | Construção (servidor) | `configuracao.server.ts`, `configuracao/acoes.server.ts` e os testes `configuracao.server.test.ts`, `acoes.server.test.ts`, `configuracao.functions.test.ts` | Salvar voz: chama a ElevenLabs e grava `{ finalidade: "voz", provedor: "elevenlabs", modelo: "", workspace_id: null }`. 401 não grava. As 5 combinações cruzadas dão `provedor_nao_permitido` com 0 fetch. Sem admin dá `sem_acesso` com 0 fetch. Remover voz funciona e remover resposta continua `nao_permitido`. Listar e trocar com voz são recusados. Revalidar voz dá ativa, e 401 dá `invalida`. A entrada aceita voz e elevenlabs. |
| C2 | Construção (onboarding) | `voz/EtapaVoz.tsx`, `despertar/EtapaDespertar.tsx`, `cerebro/EtapaCerebro.tsx` (P8), `lista/pecas.tsx` (PainelCab), `lista/dados.ts` (LOGO, `semAudio`), `Onboarding.module.css` (P12), `public/logos/elevenlabs-icone.svg` e os testes `c4-despertar.test.tsx` e `v1-etapa-voz.test.tsx` | Itens da lista de aceite da C2, logo abaixo da tabela. |
| C3 | Construção (Configuração) | `CartaoVoz.tsx` (novo), `TelaConfiguracao.tsx`, `Fluxo.tsx`, `leitura.ts` (`lerVoz`), `dados.ts` (a constante da ElevenLabs), `pecas.tsx`/`estilos.ts` se precisar; testes `t3-configuracao.test.tsx` e `c5-configuracao-banco.test.tsx` | Itens da lista de aceite da C3, logo abaixo da tabela. |

**Aceite da C2:**
- O despertar sem voz mostra a frase de D4 e "Configurar a ElevenLabs". O clique faz o `pousar` e `avancar` uma vez; o clique duplo com movimento reduzido também avança uma vez só.
- Com o cérebro da OpenAI, aparece a variante da frase. Com voz, aparecem o texto e o botão de hoje, com `irPara("conversa")`.
- A Voz:
  - `salvarChaveIA` é chamado exatamente com o objeto do contrato, e o campo fica limpo;
  - o ok mostra "A voz da Nina está conectada.";
  - `chave_invalida` mostra "Colar outra chave", e `sem_sessao` mostra "Entrar de novo";
  - o "Próximo" faz `rolarAteEMedir("disco-mira")`, depois `pousar(·, "acordada")`, e `avancar` uma vez 240 ms depois; com movimento reduzido, avança sem `pousar`;
  - o "Fazer depois" grava `pulou`, avança sem `pousar` e sem salvar;
  - a chegada com voo faz `voar({…, tamanho: 96}, { duracaoMs: 900 })` e depois `soltar({ desvanecer: true })`, uma vez só no StrictMode;
  - quem volta com a chave vê o ok com "terminada em", e o "Trocar chave" volta ao formulário;
  - o clique duplo em Validar salva uma vez;
  - a chave nunca vai para o sessionStorage.
- tsc 0 e a suíte inteira verde.

**Aceite da C3:**
- No modo exemplo: o cartão "Não configurada", depois "Conectar a ElevenLabs", o fluxo, o ok e por fim o cartão "Conectada, com a ElevenLabs" com "terminada em".
- Remover pelo diálogo "Remover a chave de voz?" volta a "Não configurada".
- O "Conferir tudo" desliga "Conectar a ElevenLabs".
- No banco: `salvarChaveIA` e `removerChaveIA` com o objeto exato, e a linha `voz` ativa vira "Conectada".
- O fio continua com 4 nós.
- tsc 0 e a suíte inteira verde.

## 4. Execução

- **Agora, em paralelo:**
  - F2 e F3, cada uma com 1 escritor (opus, high) e 1 revisor (opus, high), em worktrees `--detach` próprias;
  - o revisor do SQL do F1 (opus, max).
- **Depois, em sequência.** Os tipos do banco travam B e a construção, e só chegam com o types.ts do Lovable.
  1. O F1 vai ao agente do Lovable, com o OK do Davi e os ids confirmados.
  2. `git fetch` e a worktree de construção a partir da `origin/main` nova, juntando F2 e F3.
  3. B, pela sessão principal.
- **Depois, em paralelo:** C1, C2 e C3 (opus, medium), cada uma numa worktree com a base B. Os arquivos não se cruzam.
- **Sessão principal:**
  - juntar tudo, tsc e suíte;
  - prints no vite dev, em 1440 e 390 px (e 360 px para a barra), com o Supabase e as funções de servidor respondidos pelo `rede`.
- **Revisão final, em paralelo:** banco + servidor (max), onboarding (xhigh) e Configuração (xhigh). Depois 1 corretor (high) e a checagem do corrigido (medium).
- **Entrega:**
  - copiar para `/work/fresh-start`, conferindo antes os arquivos em comum com a sessão do QR code;
  - atualizar "Depois do remix" no `CLAUDE.md` (o onboarding passa a ter a voz, opcional);
  - commit só com ordem do Davi.
- **Agentes:** nunca usam MCP, ssh, docker, a rede nem git que grave. Todo prompt termina com `acoes_com_efeito`, e os transcritos são conferidos com jq.
