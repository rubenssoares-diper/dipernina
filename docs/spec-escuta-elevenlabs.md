# A chave da ElevenLabs também na Escuta: spec e plano (03/11/2026)

Objetivo: o admin conecta a chave da ElevenLabs direto no cartão Escuta, e cada cartão (Escuta e Voz) pergunta se a mesma chave vale também para o outro. Base: `docs/spec-voz-uso.md` (a Nina fala e ouve com a ElevenLabs) e os mapas do código em `scratchpad/mapa-escuta-elevenlabs/`.

## 1. Decisões

**Do Davi (03/11, respostas às 4 perguntas):**
- **E1. A escuta pela chave da voz fica.** Sem chave de escuta e sem cérebro OpenAI ou OpenRouter, a chave da voz continua transcrevendo (D5 de `spec-voz-uso.md`, mantida). Por isso o "Não" na Voz não desliga a escuta, e a pergunta diz o que a escuta usa hoje.
- **E2. Cada cartão guarda a sua chave.** A pergunta volta sempre que uma chave nova da ElevenLabs é aceita, inclusive ao trocar. Remover tira só daquele cartão. Os dois mostram "Mesma chave da Voz da Nina" e "Mesma chave da Escuta de áudio" quando é a mesma chave.
- **E3. No "Sim" da Escuta para a voz, a lista de vozes aparece ali mesmo,** com "Ouvir", "Salvar a voz" e "Escolher depois".
- **E4. No onboarding, a chave aceita na etapa Voz vale também para a escuta, sem perguntar.** A pergunta fica só na Configuração.

**Premissas:**
- **P1. Banco.** Uma migration troca o check `ia_chaves_elevenlabs_so_voz` (0012) por um que aceita a ElevenLabs em `voz` e em `transcricao` (B1). O agente do Lovable aplica, com OK do Davi. A linha `voz` continua só com a ElevenLabs.
- **P2. Cópia no servidor.** A cópia é feita no servidor: abre a chave da origem e grava de novo no destino. O dado cifrado não pode ser copiado como está, porque a cifra amarra o id da linha (`aadChave`). A chave nunca volta para a tela, e a cópia confere a chave de novo de graça (`GET /v1/user`).
- **P3. Modelo fixo.** Na escuta, a ElevenLabs usa o `scribe_v2` (`MODELO_ESCUTA_ELEVENLABS`), sem escolha de modelo. O preço já está no banco (0015).
- **P4. Ordem de quem transcreve:**
  1. a chave do cartão Escuta (OpenAI, OpenRouter, Groq ou ElevenLabs);
  2. o cérebro OpenAI ou OpenRouter;
  3. a chave da voz (E1).
- **P5. "Mesma chave".** A tela compara os 4 últimos caracteres (`ultimos4`) das duas linhas da ElevenLabs que têm chave (status diferente de `removida`).
- **P6. Quando a pergunta não aparece.** Se o outro cartão já tem a mesma chave em uso (ElevenLabs, `ativa` ou `sem_credito`, `ultimos4` iguais), a pergunta não aparece. No lugar, uma linha diz que o outro cartão já usa a chave.
- **P7. A cópia substitui.** Se o outro cartão tem outra chave (de outro provedor ou outra da ElevenLabs), o "Sim" a substitui, e a pergunta diz qual chave sai.
- **P8. Onboarding.** A cópia usa `seLivre`: copia se a escuta está vazia, removida ou já é da ElevenLabs, e não troca uma chave de outro provedor. É de melhor esforço: uma falha não muda a etapa, e a escuta segue pela voz (E1).
- **P9. Falha na cópia, na Configuração.** O erro aparece na própria pergunta, e os botões continuam (o "Sim" tenta de novo).
- **P10. "Escolher depois".** Entra na lista de vozes que vem logo depois de uma chave, nos fluxos "escuta" e "voz". O fluxo "vozes" (Trocar a voz) continua só com Cancelar.
- **P11. Conferência e marcas.** A conferência das duas linhas continua grátis. A guarda do `sem_permissao` no "Conferir tudo" passa a valer para as duas linhas da ElevenLabs. Uma marca (sem crédito, inválida) cai só na linha que foi usada.
- **P12. Tela cheia do celular** (achado nos prints, 03/11): com a pergunta, o "Chave aceita" fica mais alto que a tela. A tela cheia do fluxo (`.cfFluxo` fixa, abaixo de 900 px) herdava o `align-self: flex-start` do `.secao` da lista, que deixa a caixa fixa da altura do conteúdo: passava do fim da tela e não rolava. Ela passa a esticar (`align-self: stretch`), do tamanho da tela e com rolagem. Vale para todos os fluxos em tela cheia.

**Fora:**
- escolher o modelo do Scribe;
- uma chave única ligada aos dois cartões (a alternativa de E2);
- mudar a ordem de P4;
- a lacuna antiga do despertar (não vê OpenRouter nem chave de escuta gravada).

**Limites conhecidos:**
- Duas chaves diferentes com os mesmos 4 últimos caracteres aparecem como "Mesma chave" (raríssimo).
- Com a mesma chave nas duas linhas, um erro achado num uso marca só aquela linha, até a outra falhar também.
- Os acessos Speech to Text e Text to Speech não se conferem de graça. A falta deles aparece no uso, como hoje.

## 2. Contratos

**B1. Banco.** O texto está em `scratchpad/sql-escuta/escuta-elevenlabs.sql`. Um ALTER só, atômico, que pode rodar duas vezes (se o agente do Lovable voltar com erro ou tempo esgotado depois de gravar, o reenvio não quebra com 42710):
```sql
alter table public.ia_chaves
  drop constraint if exists ia_chaves_elevenlabs_so_voz,
  drop constraint if exists ia_chaves_elevenlabs_voz_ou_escuta,
  add constraint ia_chaves_elevenlabs_voz_ou_escuta
    check (provedor::text <> 'elevenlabs' or finalidade::text in ('voz', 'transcricao'));
```
Antes de mandar, conferir no PGlite com o arquivo duas vezes (`NINA_SQL_EXTRA=<b1>,<b1> vitest run src/test/banco/base.test.ts`). Depois do apply, o SELECT de conferência lê `conname` e `pg_get_constraintdef(oid)` de `pg_constraint` onde `conrelid = 'public.ia_chaves'::regclass`: `ia_chaves_elevenlabs_voz_ou_escuta` existe e `ia_chaves_elevenlabs_so_voz` sumiu (o `if exists` não avisa se o check antigo tiver outro nome).

**S1. `salvarChaveIALogica`** (`mensageria/configuracao.server.ts`):
- Aceita `{ finalidade: "transcricao", provedor: "elevenlabs" }`. Confere com `validarChaveElevenLabs` e grava o modelo `MODELO_ESCUTA_ELEVENLABS`, seja qual for o modelo que veio da tela.
- Textos novos das recusas:
  - resposta com ElevenLabs: "A ElevenLabs não responde às mensagens: ela fica na voz e na escuta.";
  - Anthropic na transcrição: "A Anthropic não transcreve áudio. Para a transcrição, use uma chave da OpenAI, da OpenRouter, da Groq ou da ElevenLabs.".
- A recusa da voz com outro provedor não muda.

**S2. `usarChaveElevenLabsLogica(ctx, entrada, opcoes?)`** (`mensageria/configuracao/acoes.server.ts`). Os tipos `EntradaUsarChaveElevenLabs` e `ResultadoUsarChaveElevenLabs` já estão no arquivo. O passo a passo:
1. Sem admin, devolve `SEM_ACESSO`. A origem é o outro cartão: `para === "voz"` copia da `transcricao`, e vice-versa.
2. Com `seLivre`, lê `lerResumoChaveIA(para)`:
   - destino com chave de outro provedor: devolve `{ ok: true, copiada: false }`;
   - destino com a mesma chave da ElevenLabs em uso (`ativa` ou `sem_credito`, com os mesmos `ultimos4` da origem): devolve o mesmo. A comparação fica logo depois de ler a origem (passo 3). Marcada como `invalida`, a chave é conferida e gravada de novo;
   - erro de leitura: devolve `{ ok: false, erro: "erro_ao_ler" }`.
3. Lê a origem com `lerChaveGuardada`. Se faltar, devolve a falha `FaltaChave` que voltou. Se não for da ElevenLabs, devolve `falhaChave("provedor_nao_permitido", "A chave do outro cartão não é da ElevenLabs.")`.
4. Confere com `validarChaveElevenLabs(chave, opcoes)`. Se recusar, devolve a falha, e nada é gravado.
5. Grava com `gravarChaveIA({ finalidade: para, provedor: "elevenlabs", modelo: para === "transcricao" ? MODELO_ESCUTA_ELEVENLABS : "", workspace_id: null, chave, membroId })`. A auditoria sai sozinha. Se a gravação falhar, devolve `falhaChave(erroDeGravacao(e), "Não conseguimos usar a chave agora. Tente de novo em instantes.")`.
6. Devolve `{ ok: true, copiada: true, ultimos4, status: "ativa" }`. A chave nunca vai em resposta, erro nem log.

A função de servidor `usarChaveElevenLabs` e o validador `lerEntradaUsarChaveElevenLabs` já existem em `configuracao.functions.ts`.

**S3. Transcrição** (`ia/transcrever.server.ts`):
- Em `chaveDeTranscricao`, a chave própria da escuta com a ElevenLabs entra primeiro, com `modeloTranscricao: MODELO_ESCUTA_ELEVENLABS`.
- O último recurso pela voz continua.
- As marcas caem na linha usada.

**S4. Modelo e "Conferir tudo"** (`acoes.server.ts`):
- `trocarModeloIALogica`, na transcrição com ElevenLabs: `falhaChave("provedor_nao_permitido", "A escuta pela ElevenLabs não tem modelo para trocar.")`.
- `listarModelosDaChaveLogica` continua recusando. Corrigir o comentário.
- `revalidarChaveIALogica`: a guarda do `sem_permissao` (status `invalida` com `ultimo_erro` `sem_permissao` continua `invalida`) vale para qualquer linha com `provedor === "elevenlabs"`. A conferência da voz escolhida continua só na `voz`.

**T1. Dados da Configuração** (`plataforma/dados/configuracao.ts`):
- `AcoesConfiguracao.usarChaveElevenLabs(para: "voz" | "transcricao"): Promise<ResultadoConfiguracao<{ ultimos4: string | null }>>`. `null` quer dizer que nada foi copiado.
- No banco, chama `servidor.usarChaveElevenLabs({ para })` por `chamar("chaves", …)`, que relê as chaves.
- No exemplo:
  - lê `chaveDe(origem)`, que precisa ser da ElevenLabs e não removida; senão devolve `{ ok: false, erro: "sem_chave" }`;
  - grava com `ex.trocarChaveIA(para, { provedor: "elevenlabs", modelo: para === "transcricao" ? "scribe_v2" : "", ultimos4: origem.ultimos4 })`.
- `ServidorConfiguracao.usarChaveElevenLabs: (d: EntradaUsarChaveElevenLabs) => Promise<ResultadoUsarChaveElevenLabs>`, ligada em `SERVIDOR_CONFIGURACAO`.

**T2. Dados do onboarding** (`plataforma/dados/onboarding.ts`, `onboarding/Onboarding.tsx`):
- `usarChaveElevenLabs: (entrada: EntradaUsarChaveElevenLabs) => Promise<ResultadoUsarChaveElevenLabs>` entra em `ServidorOnboarding`, `DadosOnboarding`, no banco (`aposServidor` com `CHAVES.chaves`), em `OpcoesDadosMemoria` e `criarDadosOnboardingMemoria` (se não for passada, rejeita com `NAO_LIGADO`) e no `SERVIDOR` do `Onboarding.tsx`.
- `escutaGravada`: só os comentários.

**T3. Leitura** (`configuracao/leitura.ts`):
- `LeituraE.mesmaChaveDaVoz: boolean` e `LeituraV.mesmaChaveDaEscuta: boolean` (P5). Os dois valem `true` quando as linhas `transcricao` e `voz` são ambas da ElevenLabs, as duas têm chave (status diferente de `removida` e `ultimos4` não nulo) e os `ultimos4` são iguais.
- `cerebroTranscreve` continua (é usado em T5).

**T4. Provedores** (`configuracao/dados.ts`):
- `Transcritor.id` passa a aceitar `"elevenlabs"`.
- O 3º item de `TRANSCRITORES`: `{ id: "elevenlabs", nome: "ElevenLabs", artigo: "a", logo: LOGO.elevenlabs, linha: "Transcreve com o Scribe. A mesma chave também pode dar a voz da Nina.", modelo: "scribe_v2" }`.
- A ajuda nova: `AJUDA_CHAVE_ESCUTA_ELEVENLABS = "Na ElevenLabs, crie a chave em Developers → API Keys e ligue os acessos User e Speech to Text. Para usar a mesma chave na voz, ligue também Text to Speech e Voices (leitura)."`

**T5. As perguntas** (arquivo novo `configuracao/tambem.ts`, funções puras):
```ts
export type PerguntaTambem = { titulo: string; detalhe: string; sim: string; nao: string };
export function perguntaUsarNaVoz(voz: LeituraV, ultimos4Nova: string): PerguntaTambem | null;
export function perguntaUsarNaEscuta(esc: LeituraE, ultimos4Nova: string): PerguntaTambem | null;
```
`null` quando o outro cartão já tem a mesma chave em uso (P6).

`perguntaUsarNaVoz`:
- título "Usar esta chave também na voz?", botões "Sim, usar na voz também" e "Não, só na escuta";
- detalhe sem chave na voz (nula, removida ou sem `ultimos4`): "Com a mesma chave, a Nina também responde por áudio. Em seguida, você escolhe a voz.";
- detalhe nos outros casos: `A voz hoje usa a chave terminada em ${u4}. No Sim, ela passa a usar esta, e você confere a voz em seguida.`

`perguntaUsarNaEscuta`:
- título "Usar esta chave na escuta também?", botões "Sim, usar na escuta também" e "Não, só na voz".
- O detalhe, nesta ordem:
  1. a escuta tem chave (status diferente de `removida` e `ultimos4` não nulo) de outro provedor: `O cartão Escuta tem a chave da ${nome}, terminada em ${u4}. No Sim, ela sai, e a escuta passa a usar esta.` O `nome` é OpenAI, Groq ou OpenRouter.
  2. a escuta tem uma chave da ElevenLabs (outra, ou a mesma marcada como inválida): `O cartão Escuta tem uma chave da ElevenLabs, terminada em ${u4}. No Sim, a escuta passa a usar esta.`
  3. sem chave de escuta e com `esc.cerebroTranscreve`: "Hoje a Nina ouve os áudios com a chave do cérebro. No Sim, ela passa a ouvir com a ElevenLabs."
  4. nos outros casos: "Hoje a Nina já ouve os áudios com a chave da voz, porque não há chave de escuta. No Sim, a chave fica também no cartão Escuta e continua lá se você tirar a voz."

**T6. Fluxos** (`configuracao/Fluxo.tsx`):

Na lista da escuta:
- A lista mostra os 3 provedores de `TRANSCRITORES`.
- Com a ElevenLabs escolhida, o campo usa a ajuda `AJUDA_CHAVE_ESCUTA_ELEVENLABS` e os passos `PASSOS_VOZ`.
- A recusa por falta de acesso ou de crédito segue a da voz (`recusaVoz`).

No "Chave aceita" de uma chave da ElevenLabs (escuta ou voz):
- **A pergunta.** O fluxo calcula a pergunta (T5) com a leitura do outro cartão no momento do aceite, e ela não muda enquanto está na tela. Com pergunta, o painel mostra o título e o detalhe, e dois botões: `val-pri` = `sim` e `val-sec` = `nao`. O anúncio vira `${ok.titulo} ${ok.detalhe} ${pergunta.titulo}`.
- **Sem pergunta** (P6), o painel fica como hoje e ganha uma linha:
  - na escuta: "A Voz da Nina já usa esta chave.";
  - na voz: "A Escuta de áudio já usa esta chave.".
- **"Sim".** Chama `acoes.usarChaveElevenLabs(para)`. O botão fica carregando e os dois ficam desligados.
  - Se der certo, as duas origens vão para a lista de vozes: na escuta (E3), com o título `TITULO_VOZES`, o subtítulo `SUB_VOZES` e sem "Voltar"; na voz, como hoje.
  - Se falhar, aparece `<p role="alert">` com o texto da falha (`textoFalhaAcao`), e os botões continuam (P9).
- **"Não".** Na escuta, o fluxo conclui. Na voz, vai para a lista de vozes.

Na lista de vozes que vem logo depois de uma chave (fluxos "escuta" e "voz"):
- Ganha o botão "Escolher depois", com `id="cfg-vozes-depois"` e a variante contorno, ao lado de "Salvar a voz".

As mensagens de fim (`aoAvisar`):
| Fluxo e escolha | Mensagem |
|---|---|
| escuta, "Não" ou sem pergunta | "Escuta ligada. A Nina já entende os áudios." (como hoje) |
| escuta, "Sim", depois "Salvar a voz" | "Escuta ligada e voz salva. As duas usam a mesma chave." |
| escuta, "Sim", depois "Escolher depois" | "Escuta ligada, e a voz usa a mesma chave. Escolha a voz no cartão Voz da Nina." |
| voz, "Sim", depois "Salvar a voz" | "Voz salva. A escuta também usa esta chave." |
| voz, "Não" ou sem pergunta, depois "Salvar a voz" | "Voz salva." (como hoje) |
| voz, "Sim", depois "Escolher depois" | "Voz conectada, e a escuta também usa esta chave. Escolha a voz quando quiser." |
| voz, "Não" ou sem pergunta, depois "Escolher depois" | "Voz conectada. Escolha a voz quando quiser." |

No "Escolher depois", quando a voz de antes continua na conta (a lista a marca como a atual), o fim da mensagem troca "Escolha a voz no cartão Voz da Nina." e "Escolha a voz quando quiser." por `A Nina continua com a voz ${nome}.`. Por exemplo: "Voz conectada. A Nina continua com a voz Voz de exemplo A.". É decisão do Davi, de 03/11, sobre um achado da revisão final.

Cancelar ou Esc fecham como hoje. A chave do cartão do fluxo já está gravada.

**T7. Cartões e textos:**
- **Cartão Escuta vazio:** uma frase só, "Com uma chave da OpenAI, da Groq ou da ElevenLabs, ela ouve e responde sozinha.", e os 3 logos pequenos.
- **Linha "Chave", só para o admin:**
  - na Escuta: `terminada em XXXX` mais " · Mesma chave da Voz da Nina" quando `esc.mesmaChaveDaVoz`;
  - na Voz: o mesmo, com " · Mesma chave da Escuta de áudio" quando `voz.mesmaChaveDaEscuta`.
- **`AVISO_ANTHROPIC_SEM_ESCUTA`:** "Com a Anthropic, a Nina não entende áudio. Adicione uma chave de Escuta (OpenAI, Groq ou ElevenLabs) ou a da voz (ElevenLabs)."
- **Remover a chave de voz com `voz.mesmaChaveDaEscuta`** (`TelaConfiguracao.tsx`):
  - o diálogo diz "A chave sai da voz: a Nina passa a responder só em texto. A Escuta de áudio continua com a mesma chave. Dá para conectar de novo quando quiser.";
  - o aviso depois diz "Chave de voz removida. A escuta continua com a mesma chave.".
- O resto dos textos não muda.

**T8. Onboarding** (`onboarding/voz/EtapaVoz.tsx`):
- No sucesso de `validar`, depois de gravar a voz, roda `void dados.usarChaveElevenLabs({ para: "transcricao", seLivre: true }).catch(() => undefined)`, sem mensagem e sem esperar.
- O "Fazer depois" não chama.
- O "Trocar chave" chama de novo, na nova validação.
- Os textos da etapa não mudam. Corrigir o comentário de `EtapaCerebro.tsx:257-259`.

## 3. Tasks

| Id | Etapa | Arquivos | Aceite (o agente roda) |
|---|---|---|---|
| F1 | fundação | `mensageria/configuracao.server.ts`, `configuracao/acoes.server.ts`, `ia/transcrever.server.ts` e os testes deles (`configuracao.server.test.ts`, `configuracao/acoes.server.test.ts`, `ia/transcrever.test.ts`, `configuracao.functions.test.ts`) | Esses 4 arquivos de teste passam, e o tsc dá 0, com casos novos para: S1 (aceita e grava `scribe_v2` mesmo vindo outro modelo; os 2 textos novos); S2 (sem admin; origem sem chave; origem de outro provedor; conferência recusa e nada é gravado; destino certo; a chave nunca no `JSON.stringify` do resultado; `seLivre` com Groq, com vazio/removida, com a mesma chave e com outra da ElevenLabs); S3 (a escuta da ElevenLabs ganha do cérebro OpenAI, com `scribe_v2`; o 401 de permissão marca a `transcricao`; o último recurso continua); S4 (trocar o modelo recusado; `sem_permissao` da escuta fica `invalida`); e o validador (`para` inválido e `seLivre` que não é booleano). |
| F2 | fundação | `plataforma/dados/configuracao.ts`, `dados/onboarding.ts`, `onboarding/Onboarding.tsx` (só o `SERVIDOR`), `configuracao/leitura.ts` (T3), `configuracao/dados.ts` (T4), `configuracao/tambem.ts` (novo), teste novo `src/test/e1-escuta-elevenlabs-dados.test.tsx` e os ajustes que compilam `c8-onboarding-banco.test.tsx` e `v1-voz-dados.test.ts` | O tsc dá 0, e passam `e1`, `c8`, `v1-voz-dados` e `lb3-avisos`, com: os 3 transcritores; `lerEscuta` com a escuta da ElevenLabs; `mesmaChave*` verdadeiro e falso (u4 diferente, removida, outro provedor); cada ramo de T5 com o texto exato (`toBe`); o banco chama o servidor com `{ para }` e relê as chaves; o exemplo copia os `ultimos4`; o onboarding tem a ação no banco e na memória; `escutaGravada` com a escuta da ElevenLabs. |
| C1 | construção | `configuracao/Fluxo.tsx`, `src/test/t3-configuracao.test.tsx`, `src/test/c5-configuracao-banco.test.tsx` e teste novo `src/test/e2-fluxo-escuta-elevenlabs.test.tsx` | Os 3 testes passam, e o tsc dá 0, cobrindo T6 inteiro: a ElevenLabs na lista; a pergunta com o texto exato; "Sim" chama `usarChaveElevenLabs` com o destino certo e abre a lista; "Não"; "Escolher depois"; as 7 mensagens; a falha da cópia com o alerta, com os botões continuando; sem pergunta, a linha nova; o anúncio; e a chave fora do DOM depois do aceite. |
| C2 | construção | `CartaoEscuta.tsx`, `CartaoVoz.tsx`, `TelaConfiguracao.tsx`, `leitura.ts` (só o aviso), `src/test/lb3-avisos.test.tsx`, `src/test/c2-cerebro.test.tsx` e teste novo `src/test/e3-cartoes-escuta-voz.test.tsx` | Os 3 testes passam, e o tsc dá 0, cobrindo T7 inteiro: a frase nova com os 3 logos; as duas linhas "Mesma chave…" (e a ausência delas para quem não é admin); o aviso novo; o diálogo e o aviso de remover a voz compartilhada. |
| C3 | construção | `onboarding/voz/EtapaVoz.tsx`, `onboarding/cerebro/EtapaCerebro.tsx` (comentário) e `src/test/v1-etapa-voz.test.tsx` | O teste passa, e o tsc dá 0, com: a cópia pedida com `{ para: "transcricao", seLivre: true }` no sucesso; a falha da cópia não muda o "Chave aceita"; "Fazer depois" não chama; "Trocar chave" chama de novo. |
| D | sessão principal | `CLAUDE.md` ("Depois do remix": onboarding e a migration B1), `docs/spec-voz-uso.md` (nota na D5) | Leitura. |

## 4. Execução

- **Contratos (sessão principal, feito):** os tipos de S2, a função de servidor e o validador, na worktree `/tmp/wt-escuta-el`.
- **Fundação:** F1 e F2 rodam em paralelo, porque os arquivos não se cruzam e F2 só usa os tipos de S2.
  - Cada uma numa worktree própria, criada a partir da base.
  - Cada uma passa por 1 revisor que lê o diff contra o contrato; os achados altos e médios voltam para quem fez.
  - Depois, a sessão principal junta as duas na base e roda a suíte inteira.
- **Construção:** C1, C2 e C3 rodam em paralelo, sobre a base com a fundação, cada uma na sua worktree.
  - Os testes são divididos por dono, para ninguém mexer no arquivo do outro.
  - Se uma troca de texto de C2 quebrar um teste de C1, a sessão principal corrige ao juntar.
- **Sessão principal:** juntar, rodar a suíte inteira e o build, tirar os prints (Escuta e Voz em 1440 e 390 px, com a pergunta, a lista na escuta e os cartões com "Mesma chave") e fazer D.
- **Revisão final:** 3 revisores em paralelo (servidor e banco no máximo; telas da Configuração e onboarding com dados no xhigh), 1 corretor e a checagem do que foi corrigido.
- **Entrega, só da sessão principal:** B1 ao agente do Lovable (com OK) e a conferência por SELECT; o commit e o push com a ordem do Davi; a publicação com OK; e o teste real.
