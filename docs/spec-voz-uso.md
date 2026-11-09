# Spec: a Nina fala e ouve com a ElevenLabs

Pedido de 02/11/2026: usar a chave da ElevenLabs que o admin já guarda (`docs/spec-voz-elevenlabs.md`, D1). Com ela, a Nina transcreve os áudios dos leads e responde por áudio no WhatsApp. As perguntas foram fechadas com o Davi em 2 blocos ("ok" às 7 recomendações). A pesquisa da API, com as fontes, está na memória `voz-uso-decisoes`. Os mapas dos leitores, com arquivo e linha, estão no scratchpad desta sessão (`mapa-uso-voz/*.md`).

## 1. Decisões

**Do Davi:**
- D1. **Quando.** O cartão Voz ganha uma opção com 3 escolhas: "Quando o lead manda áudio" (padrão), "Sempre" e "Nunca".
- D2. **Como.** As bolhas viram um áudio só. Link, e-mail e chave PIX vão em texto logo depois. Nesse modo a Nina escreve como quem fala, sem emoji nem lista.
- D3. **Voz.** Sai de uma lista das vozes da conta da ElevenLabs, com botão de ouvir. É escolhida no cartão Voz e na etapa Voz do onboarding, logo depois de a chave ser aceita. Sem voz escolhida, a resposta vai em texto.
- D4. **Modelo.** `eleven_multilingual_v2`, fixo. Custa US$ 0,08 por mil caracteres.
- D5. **Escuta.** A ElevenLabs (Scribe v2, US$ 0,22/h) só transcreve quando não houver outra chave que transcreva: nem a de áudio, nem a do cérebro OpenAI ou OpenRouter. Nesse caso o cartão Escuta mostra "Ativa, usando a chave da voz". Desde 03/11 (docs/spec-escuta-elevenlabs.md), a ElevenLabs também pode ser a chave do próprio cartão Escuta, e esse último recurso pela voz continua.
- D6. **Erro.** Quando a fala dá erro, falta crédito ou falta tempo no worker, a resposta sai em texto na hora.
  - O cartão Voz mostra o motivo: "Sem crédito", "Chave inválida" ou "A voz escolhida não existe mais na conta".
  - A voz entra no fio da Saúde e no "Conferir tudo". Isso muda a P9 da spec da voz.
- D7. **Custo.** O preço de lista vai em `ia_precos` por migration de dados.
  - No Dashboard, a voz ganha uma linha própria no quadro "Por tipo".
  - Ela entra no total e no custo da conversa (na ficha do Chat).
  - Fica fora do "custo por conversa" e do custo por etapa.

**Premissas aceitas com o "ok":**
- O áudio é gerado na rodada, em OGG/Opus, e guardado no bucket `midias`. O envio usa o caminho de mídia de hoje.
- "O lead mandou áudio" quer dizer que há um áudio entre as entradas da rodada.
- O `concluir_rodada` é recriado com a mesma assinatura, e há colunas novas. Tudo vai pelo agente do Lovable.
- No Chat, o áudio da Nina usa a bolha de áudio de hoje, com o texto falado embaixo.
- Enquanto o áudio é feito, o lead vê "digitando…".
- A transcrição pela ElevenLabs segue as regras de hoje.
- Cada fala e cada transcrição gravam uma linha de custo.
- O "Conferir tudo" não gasta crédito.
- Ao trocar a chave, a voz continua se existir na conta nova; senão, a tela pede para escolher de novo.

**Premissas (técnicas):**
- P1. **Banco.** São 3 migrations, nesta ordem, pelo agente do Lovable: enums, estrutura e preços (SQL na seção 2).
  - A escolha fica em `configuracao`, que sobrevive à troca e à remoção da chave: `voz_resposta`, `voz_id`, `voz_nome` e `voz_erro`.
  - O modelo é uma constante no código. A linha `voz` da `ia_chaves` continua com `modelo = ''`.
- P2. **Formato.** A saída é `opus_48000_32`: OGG/Opus a cerca de 4 KB por segundo.
  - A fala tem no máximo 1.000 caracteres (cerca de 70 s e 280 KB). Fica abaixo dos 512 KB em que a Meta ainda mostra o play da nota de voz.
  - O mime gravado é `audio/ogg`. Os 4 adaptadores já mandam OGG como nota de voz: Meta `voice: true`, Zernio `voiceNote`, Z-API `send-audio` e Evolution `sendWhatsAppAudio`.
- P3. **Ferramenta.** Em modo fala, a ferramenta `responder` recebe `{ fala, textos? }` em vez de `{ bolhas }`.
  - `fala` vira o áudio. `textos` traz no máximo 2 bolhas: o que o lead precisa ler ou copiar.
  - As instruções ganham, no fim, o bloco de fala. Isso não preserva o cache do prompt.
    - Na Anthropic, as ferramentas vêm antes das instruções no prefixo, e o modo fala muda a ferramenta `responder`.
    - No modo "Quando o lead manda áudio", cada troca entre texto e áudio na mesma conversa paga a escrita do cache.
    - Limite aceito (revisão final): uma ferramenta só para os dois modos mudaria a P3 e a C1.
  - Texto final sem a ferramenta continua indo em bolhas de texto.
- P4. **Tempo.** Em modo fala, a IA tem até `fimEm − 3 s − 6 s`. Se isso deixar menos de 10 s, a IA fica com o tempo de hoje.
  - A fala tem teto de 15 s, cortado pelo prazo. Com menos de 4 s, a fala nem é pedida e a resposta vai em texto.
  - Não há nova tentativa na rodada: uma falha vai para o texto na hora (D6).
- P5. **Arquivo.** O servidor gera o id da mensagem (`crypto.randomUUID()`) e grava o arquivo em `<conversa_id>/<id>` (o `caminhoMidia` de hoje). O `concluir_rodada` cria a mensagem com esse id.
  - Se a gravação falhar, a resposta vai em texto.
  - Um arquivo de rodada cancelada fica no bucket, sem mensagem que aponte para ele (limite aceito).
- P6. **Histórico.** O áudio da Nina entra como o texto falado, sem o marcador "[áudio]", porque o marcador descreve o que o lead mandou. O áudio da equipe continua como hoje.
- P7. **Erros da fala** (contrato na seção 2):
  - 401 de cota e 402 marcam a chave da voz como `sem_credito`.
  - Os outros 401 e o 403 a marcam como `invalida`.
  - O 401 com `detail.status` contendo `permission` também marca `invalida`, com `ultimo_erro = 'sem_permissao'`. Isso vale na fala e na escuta (revisão final). É a chave criada sem o acesso Text to Speech ou Speech to Text.
    - O cartão mostra "Chave inválida" (D6) e diz que falta um acesso, com o caminho: ligar os acessos na ElevenLabs e trocar a chave.
    - O "Conferir tudo" não volta essa chave para `ativa`. O `GET /v1/user` não confere esses acessos, e voltar faria o cartão alternar a cada áudio. Só uma chave salva de novo (Trocar a chave) volta a valer.
  - 404, ou `detail.status` com `voice_not_found`, grava `configuracao.voz_erro = 'voz_nao_encontrada'`.
  - Uma fala que dá certo volta `sem_credito` para `ativa` e limpa o `voz_erro` da mesma voz.
  - A chave nunca vai para log, erro ou resposta.
- P8. **Escuta pela ElevenLabs.**
  - É um `POST /v1/speech-to-text` multipart com `model_id = scribe_v2` e o cabeçalho `xi-api-key`.
  - A duração sai de `audio_duration_secs` ou, sem ele, do `end` da última palavra. O custo é `audio_por_minuto × minutos`.
  - 401 de cota é `sem_credito`; os outros 401 marcam `invalida`, como hoje. O 401 de permissão segue a P7, com `ultimo_erro = 'sem_permissao'`.
  - O pedido usa `redirect: "manual"`, como a fala, porque a chave vai no `xi-api-key`. Um 3xx vira `audio_sem_transcricao`, sem marcar a chave.
- P9. **Vozes.** A lista sai de `GET /v2/voices?page_size=100`, em até 3 páginas. As vozes com `verified_languages` em português vêm primeiro, depois a ordem do nome.
  - A prévia é o `preview_url` em português, quando houver, ou o geral. É de graça e toca no navegador.
  - A escolha é conferida por `GET /v1/voices/{voice_id}`, e o nome gravado vem da resposta, nunca do navegador.
  - O `voice_id` é conferido por `^[A-Za-z0-9_-]{1,64}$` antes de entrar numa URL.
- P10. **Auditoria.** Trocar o modo ou a voz grava `auditoria` com `voz_alterada`. O detalhe leva `{ modo, modo_anterior }` ou `{ voz_nome, voz_nome_anterior }`, sem dado pessoal.
- P11. **Troca e remoção da chave.** O `salvarChaveIA` não muda.
  - A voz escolhida fica em `configuracao`.
  - A lista de vozes mostra quando a voz atual não está na conta: "A voz <nome> não está nesta conta. Escolha outra."
  - Se ninguém escolher, a primeira fala dá 404 e grava `voz_erro`.
- P12. **"Conferir tudo".** O `revalidarChaveIA("voz")` faz o `GET /v1/user` de hoje e, com voz escolhida, também o `GET /v1/voices/{id}`. Os dois são grátis e dividem os 10 s.
  - Ele grava ou limpa o `voz_erro` e devolve `voz: "ok" | "nao_encontrada" | "sem_voz"`.
- P13. **Saúde.** O 5º nó é "Fala · Voz da Nina", depois do cérebro. Ele nunca fica em `erro`, porque a falha da fala não para a Nina.
  - Fica neutro sem chave ou no modo "Nunca".
  - Fica `ok` com a chave ativa, a voz escolhida e sem `voz_erro`.
  - Fica `atencao` nos outros casos.
- P14. **Escuta na tela.** `lerEscuta` segue a ordem do servidor. A chave em uso é a que não está removida nem inválida.
  - A ordem é: chave de áudio, depois o cérebro OpenAI ou OpenRouter, depois a voz.
  - `viaVoz` vale só quando as duas primeiras não estão em uso e a voz está.
- P15. **Cartão Voz.** Com chave, o cartão mostra:
  - as linhas "Chave", "Última validação" e "Voz" (o nome, ou "Nenhuma escolhida");
  - o grupo "Responder em áudio", com 3 opções que salvam ao escolher;
  - os botões "Escolher a voz" (ou "Trocar a voz"), "Remover a chave de voz" e "Trocar a chave de voz";
  - o aviso do motivo (seção 2).
  - Tudo fica desligado durante o "Conferir tudo".
- P16. **Lista de vozes.** É um componente comum (`SeletorVoz`, em `onboarding/lista/`), usado no `Fluxo` (tipo novo `vozes`) e na `EtapaVoz`.
  - É um grupo de opções com setas e foco que anda.
  - A linha mostra o nome, o detalhe e o selo "Português", com "Ouvir" quando há prévia.
  - Mostra 6 vozes e um "Mostrar mais" de 6 em 6.
  - Um `<audio>` só toca uma prévia por vez, e só depois de clique. A prévia para ao sair e ao desligar.
- P17. **Onboarding.**
  - A lista aparece no "Chave aceita", entre a linha do cadeado e os botões (prop nova `extra` do `BlocoOk`). O cartão cresce como no QR.
  - Escolher só marca a voz na tela, porque a seta do teclado também escolhe e gravar a cada seta seria uma gravação por voz. O "Próximo" grava a voz marcada, se ela mudou, antes do voo; se gravar falhar, mostra o erro no bloco e não avança.
  - Sem voz marcada, o "Próximo" avança sem gravar. O foco fica nele.
  - Na Configuração, a voz marcada é gravada no "Salvar a voz".
  - Quem volta com a chave vê a lista ao abrir.
  - O despertar não muda: quem tem a chave e não tem voz escolhe a voz na Configuração.
  - O `estado.ts` não muda: a voz atual vem do `listarVozes` (`atual`).
- P18. **Modo exemplo.** A lista de exemplo tem 3 vozes: "Voz de exemplo A", "B" e "C", sem prévia, porque a demo não toca áudio inventado.
  - O exemplo do Dashboard não gera fala (como o onboarding): a linha mostra US$ 0,00.
- P19. **Textos da tela.**
  - No Chat (bolha), na gaveta do Kanban e nos Contatos, o áudio da Nina troca "Transcrição da Nina" por "O que a Nina falou", e o prefixo de leitor "Transcrição: " por "Texto falado: ".
  - No Dashboard, a linha se chama "voz da Nina" e aparece sempre, como "onboarding".

**Fora:**
- voz clonada feita pelo app (a clonada na ElevenLabs aparece na lista);
- "gravando áudio…" no lugar de "digitando…";
- áudio no teste do onboarding (Conversa);
- residência de dados;
- limpar do bucket os arquivos de rodada cancelada.

**Limites conhecidos** (revisão final):
- Depois de uma fala que deu certo, as 3 ou 4 gravações no banco (reativar a chave, limpar o `voz_erro` e o custo) não têm teto próprio. O pedido da fala e a gravação no bucket têm.
- No onboarding, o "Chave aceita" com a lista guarda em cima o espaço do cabeçalho da etapa, como o QR e o Cérebro. Em 1440×900 e em 390×844, o "Próximo" fica abaixo da dobra; o foco vai nele e a tela rola até ele.
- O cache do prompt: ver a P3.

## 2. Contratos

### Banco: 3 migrations pelo agente do Lovable, nesta ordem

Antes do apply, o SQL fica em `scratchpad/sql/`. Depois, ele fica em `drizzle/migrations/`.
- **A (enums):** `chamada_tipo` ganha `'fala'` e `auditoria_acao` ganha `'voz_alterada'`. Fica numa migration só dela.
- **B (estrutura):**
  - `configuracao` ganha 4 colunas, cada uma com um check:
    - `voz_resposta text not null default 'quando_audio'`, só com `quando_audio`, `sempre` ou `nunca`;
    - `voz_id text`, no formato `^[A-Za-z0-9_-]{1,64}$`;
    - `voz_nome text`, preenchido junto com o id e com 1 a 120 caracteres;
    - `voz_erro text`, nulo ou `voz_nao_encontrada`.
  - `ia_precos` ganha `por_mil_caracteres numeric`, maior ou igual a 0.
  - `ia_chamadas` ganha `caracteres integer`, maior ou igual a 0.
  - O `concluir_rodada` é recriado com a mesma assinatura e aceita o item de áudio. O cabeçalho da função tem o formato. O item vira uma mensagem com o id dado, texto nulo, o texto falado em `transcricao` e `midia_status = 'copiada'`. O caminho tem de ser `<conversa>/<id>`, e o item fora do formato é ignorado.
  - O `dashboard_custo` é recriado com `porTipo.fala`. Ele compara por `tipo::text`.
  - Os grants das duas funções são repetidos.
- **C (dados):** em `ia_precos`, `elevenlabs / eleven_multilingual_v2` com `por_mil_caracteres = 0.08` e `elevenlabs / scribe_v2` com `audio_por_minuto = 0.22/60`.
  - As duas linhas valem desde 2026-11-02, com a fonte `https://elevenlabs.io/pricing/api`.
  - Usa `on conflict (provedor, modelo, vigente_desde, a_partir_de_tokens) do nothing`, então pode rodar duas vezes.
  - Fica num bloco `do` que, no erro `55P04`, só avisa e pula os preços. Esse erro aparece quando o remix roda todas as migrations numa transação só, num Postgres antes do 17, e o `'elevenlabs'` da 0011 ainda não pode ser usado. Sem o bloco, ele derrubaria as outras migrations. Nesse caso, a C é mandada de novo ("Depois do remix").
  - Um item `tipo: "audio"` fora do formato some sem erro. Os itens de texto nunca levam `tipo`.

O que não muda: RLS, a `pegar_envios`, os gatilhos e o tempo real. A tabela `configuracao` já tem leitura da tabela inteira para membros, e só o servidor grava nela.

Conferência depois do apply, com SELECT puro e uma instrução por vez:
- os valores novos dos 2 enums;
- as 6 colunas e os 6 checks novos, com `convalidated = true`;
- as 2 linhas de preço;
- o `pg_get_function_identity_arguments` das 2 funções igual ao de antes;
- o `prosrc` do `concluir_rodada` contém `'audio'`;
- os arquivos novos em `drizzle/migrations/` mantêm o `::text` e a ordem;
- o `types.ts` tem as colunas e os valores.

Desfazer, também por migration nova pelo agente do Lovable e com OK:
- recriar as 2 funções com o texto das migrations 0002 e 0008;
- `drop constraint` e `drop column` das colunas novas (quebra a compatibilidade: avisar antes, item 4 de "Banco e remix");
- `delete` das 2 linhas de preço;
- os valores de enum ficam, porque não têm volta simples e sem uso não fazem mal.

### Tipos comuns: `src/features/servidor/vozes-tipos.ts`

A sessão principal escreve este arquivo antes da fundação. Ele não importa nada do servidor nem da tela.
```ts
export const MODOS_VOZ = ["quando_audio", "sempre", "nunca"] as const;
export type ModoVoz = (typeof MODOS_VOZ)[number];
export const MODO_VOZ_PADRAO: ModoVoz = "quando_audio";
export const VOZ_ID = /^[A-Za-z0-9_-]{1,64}$/;
export const MAX_NOME_VOZ = 120;
export type VozDaConta = { id: string; nome: string; detalhe: string | null; portugues: boolean; previa: string | null };
export type VozEscolhida = { id: string; nome: string };
export type ErroVozes = "chave_invalida" | "sem_permissao" | "sem_credito" | "provedor_fora" | "tempo_esgotado" | "voz_nao_encontrada";
export type ResultadoListaVozes =
  | { ok: true; vozes: VozDaConta[]; atual: VozEscolhida | null }
  | { ok: false; erro: string; mensagem?: string };
```

### F2: servidor da ElevenLabs (puro), `src/features/servidor/vozes-elevenlabs.ts`
```ts
export const ELEVENLABS_VOZES = "https://api.elevenlabs.io/v2/voices";
export const ELEVENLABS_VOZ = "https://api.elevenlabs.io/v1/voices"; // + "/" + encodeURIComponent(id)
export const MAX_PAGINAS_VOZES = 3;
export type FalhaVozes = { ok: false; erro: ErroVozes; mensagem: string };
export async function listarVozesElevenLabs(chave: string, opcoes?: OpcoesValidacao): Promise<{ ok: true; vozes: VozDaConta[] } | FalhaVozes>;
export async function conferirVozElevenLabs(chave: string, vozId: string, opcoes?: OpcoesValidacao): Promise<{ ok: true; voz: VozEscolhida } | FalhaVozes>;
```
- A chave vazia dá `chave_invalida` sem pedido. Um `vozId` fora de `VOZ_ID` dá `voz_nao_encontrada` sem pedido.
- **Listar:** `GET ?page_size=100&include_total_count=false`, mais `&next_page_token=` enquanto vier `has_more`, até 3 páginas. Leva o cabeçalho `xi-api-key`, e as páginas dividem um prazo só (`abrirPrazo`).
  - Cada voz sem `voice_id` válido ou sem `name` é pulada. O nome é aparado e cortado em 120 caracteres.
  - O `detalhe` junta `labels.gender` e `labels.accent` traduzidos, quando conhecidos. Exemplos: female → "Feminina", male → "Masculina", neutral → "Neutra", brazilian → "brasileira", portuguese → "portuguesa", american → "americana", british → "britânica". Um valor desconhecido vai como veio.
  - `portugues`: algum `verified_languages[].language` começa com `pt`, ou `labels.language` começa com `pt`.
  - `previa`: o `preview_url` da língua `pt` (com preferência por `locale` "pt-BR") ou, sem ele, o `preview_url` geral. Só vale `https:`; senão fica `null`.
  - A ordem: português primeiro, depois o nome (`localeCompare` "pt-BR").
- **Conferir:** `GET ELEVENLABS_VOZ/<id>`. Um 2xx com `voice_id` dá `{ id, nome }`, com `nome = name` aparado e cortado em 120 pontos de código (como na lista), ou o id quando não houver nome.
  - O check do banco recusa nome acima de 120 caracteres.
  - O corte por `.slice()` partiria um emoji.
  - 404, ou 400/422 com `detail.status` contendo `voice_not_found`, dá `voz_nao_encontrada`: "A voz escolhida não existe mais na conta. Escolha outra voz."
- 401, 403, 429, outros status, tempo e rede seguem a tabela do `validarChaveElevenLabs`.
  - Para isso, `chave-elevenlabs.ts` passa a exportar `msgElevenLabs`, `falhaDaResposta(r: RespostaHttp): FalhaVoz | null` (2xx dá `null`) e `falhaDoErro(e: unknown): FalhaVoz`. O `validarChaveElevenLabs` não muda de comportamento.
- A chave nunca aparece no resultado. Isso vale para o `pedir(..., [chave])` e para o `blindar` na falha, e o teste confere também dentro de `vozes[]`.

### F3: mensageria pura, `src/features/mensageria/ia/fala.ts`
```ts
export const MODELO_FALA = "eleven_multilingual_v2";
export const MODELO_ESCUTA_ELEVENLABS = "scribe_v2";
export const FORMATO_FALA = "opus_48000_32";
export const MIME_FALA = "audio/ogg";
export const MAX_CARACTERES_FALA = 1_000;
export const MAX_TEXTOS_FALA = 2;
export const RESERVA_FALA_MS = 6_000;
export const TETO_FALA_MS = 15_000;
export const MIN_TEMPO_FALA_MS = 4_000;
export const BLOCO_FALA: string; // o bloco das instruções no modo fala (texto abaixo)
export function deveFalar(p: { modo: ModoVoz; vozId: string | null; chaveEmUso: boolean; entradas: readonly { tipo: string }[] }): boolean;
export function bolhasSemFala(fala: string, textos: readonly string[], maxBolhas?: number /* 3 */): string[];
export function duracaoOgg(bytes: Uint8Array): number | null;
export function caracteresDe(texto: string): number; // pontos de código
```
- `deveFalar` dá `false` com o modo `nunca`, sem voz ou sem chave em uso. Com o modo `sempre`, dá `true`. Com `quando_audio`, dá `true` se alguma entrada for `audio`.
- `bolhasSemFala` parte a fala por linha em branco. Os `textos` ficam sempre inteiros, e a fala ocupa as bolhas que sobram (no mínimo 1): o excesso vai junto na última bolha da fala. Item vazio sai.
- `duracaoOgg` lê a posição da última página "OggS" menos o pre-skip do "OpusHead", a 48 kHz, e arredonda.
  - Dá `null` para o que não é OGG/Opus, para granule negativo e para bytes cortados.
  - Nunca lança erro.
- Texto do `BLOCO_FALA`:
  > # Esta resposta vai em áudio
  > O lead vai ouvir a sua resposta como um áudio com a sua voz. Nesta rodada, a ferramenta "responder" recebe "fala" e "textos", e não "bolhas". Em "fala", escreva o que você vai dizer, como quem fala ao telefone: frases curtas e naturais, sem emoji, sem lista, sem markdown e sem abreviações, em até uns 40 segundos. Link, e-mail e chave PIX não se falam: mande em "textos", uma bolha para cada, só com o que o lead precisa ler ou copiar.

### F4: lista de vozes (tela comum), `src/features/onboarding/lista/SeletorVoz.tsx` + `SeletorVoz.module.css`

Exportados por `lista/index.ts`.
```ts
export type EstadoListaVozes =
  | { k: "parada" } | { k: "carregando" }
  | { k: "pronta"; vozes: VozDaConta[]; atual: VozEscolhida | null }
  | { k: "falhou"; titulo: string; texto: string; semSessao: boolean };
export function useListaVozes(carregar: (() => Promise<ResultadoListaVozes>) | null): { estado: EstadoListaVozes; recarregar: () => void };
export function ListaDeVozes(p: {
  estado: EstadoListaVozes; valor: string | null; aoMudar: (id: string) => void; aoRecarregar: () => void;
  aoEntrarDeNovo?: () => void; ocupada?: string | null; desligado?: boolean; rotulo: string; idBase: string;
}): JSX.Element;
```
- `useListaVozes`:
  - com `carregar` nulo, fica `parada`;
  - ignora a resposta velha por número de pedido e sobrevive ao StrictMode, com o padrão `montado` religado do Cérebro;
  - uma exceção, ou uma resposta fora do formato, vira `falhou` com o texto próprio da lista: "Não conseguimos buscar as vozes agora. Confira a sua internet e tente de novo em instantes." Se a sessão terminou, vira `semSessao`;
  - `sem_sessao` vira `semSessao: true`, com `MENSAGEM_SEM_SESSAO`;
  - a `mensagem` do servidor vira título e texto por `separarMensagem`.
- `ListaDeVozes` mostra cada estado:
  - `carregando`: "Buscando as vozes da conta…", com ossos;
  - `falhou`: o título, o texto e "Tentar de novo" (ou "Entrar de novo");
  - `pronta` vazia: "A conta da ElevenLabs ainda não tem vozes. Adicione uma em My Voices, na ElevenLabs, e atualize a lista.", com o botão "Atualizar a lista";
  - `pronta`: o grupo de opções, com `role="radiogroup"` e `aria-label=rotulo`.
- Cada linha é um botão `role="radio"` com `aria-checked`, e o foco anda pelas setas, Home e End. Ela mostra o nome, o detalhe e o selo "Português".
  - Com `previa`, ela mostra o botão irmão "Ouvir", com `aria-pressed`, `aria-label` "Ouvir a voz <nome>" e, tocando, "Parar a voz <nome>".
- Com `atual` fora da lista, a lista mostra: "A voz <nome> não está nesta conta. Escolha outra." Isso vale também com a lista vazia.
- Decisões da F2 registradas na revisão:
  - uma voz repetida entre páginas entra uma vez só;
  - a falha de qualquer página derruba a lista inteira;
  - a prévia em português com `http:` cai para a prévia geral.
- `ocupada` mostra "Salvando…" na linha e desliga a lista. `desligado` desliga tudo e para a prévia.
- A lista mostra 6 vozes e "Mostrar mais" acrescenta 6.
- Um `<audio>` só, com `preload="none"`. Ele para ao tocar outra, ao desmontar e ao desligar. O `play()` rejeitado vira "Não deu para tocar a prévia.", sem quebrar a tela.
- As classes ficam num CSS Module próprio, com os tokens do `Lista.module.css`. Os toques têm 44 px.

### C1: mensageria (depois do `types.ts`)
- `ia/falar.server.ts`:
  ```ts
  export type ConfigVoz = { modo: ModoVoz; vozId: string | null };
  export async function lerConfigVoz(): Promise<ConfigVoz>;   // erro do banco = { modo: "nunca", vozId: null }
  export async function vozEmUso(): Promise<boolean>;          // linha "voz" sem status removida/invalida (só select de id e status)
  export type FalhaFala = "sem_chave" | "sem_tempo" | "voz_nao_encontrada" | "chave_invalida" | "sem_credito" | "passageira" | "recusada";
  export async function falar(texto: string, opcoes: { vozId: string; fimEm?: number; rodadaId?: string | null; conversaId?: string | null }):
    Promise<{ ok: true; bytes: Uint8Array; mime: string; caracteres: number; duracaoS: number | null } | { ok: false; erro: FalhaFala }>;
  ```
  - **Pedido:** `POST https://api.elevenlabs.io/v1/text-to-speech/<id>?output_format=opus_48000_32`, com corpo `{ text, model_id: MODELO_FALA }`, cabeçalho `xi-api-key`, `redirect: "manual"`, sem `Authorization` e sem `language_code`.
  - **Tempo:** o menor entre `TETO_FALA_MS` e `fimEm − agora − 1 s`. Com menos de `MIN_TEMPO_FALA_MS`, dá `sem_tempo` sem pedido.
  - **Erros:**
    - texto vazio ou acima de `MAX_CARACTERES_FALA` dá `recusada`, sem pedido;
    - chave não utilizável dá `sem_chave` (`cifra_invalida` marca a chave como `invalida`, como no `responder`);
    - 401 com `detail.status` contendo `quota`, ou 402, dá `sem_credito` e marca `sem_credito`;
    - outro 401 ou 403 dá `chave_invalida` e marca `invalida` (código `http_401` ou `http_403`);
    - 404, ou `voice_not_found`, dá `voz_nao_encontrada` e grava `configuracao.voz_erro` onde `voz_id = vozId`;
    - 429, 5xx e rede repetem uma vez se couber no tempo; depois, ou no tempo esgotado, dá `passageira`;
    - outro 4xx, ou corpo vazio, dá `recusada`.
  - **Sucesso:**
    - reativa a chave `sem_credito`;
    - limpa o `voz_erro` da mesma voz;
    - grava em `ia_chamadas` uma linha com `tipo 'fala'`, provedor `elevenlabs`, modelo `MODELO_FALA`, `caracteres`, `rodada_id`, `conversa_id`, `request_id` (cabeçalho `request-id` ou `x-request-id`) e o custo de `custoDeFala`;
    - `duracaoS` vem de `duracaoOgg`.
  - Nada vai para log.
- `ia/custo.server.ts`: `custoDeFala(precos, caracteres, hoje?)`.
  - Usa a linha do `escolherPreco(precos, 0, hoje)`.
  - Sem linha, dá `sem_preco`. Com `por_mil_caracteres` nulo, dá `sem_preco` com o `preco_id`.
  - Senão, `tabela`, com `por_mil_caracteres × caracteres / 1000`.
- `ia/transcrever.server.ts`: a terceira chave é a `voz`, utilizável, com provedor `elevenlabs` e modelo `scribe_v2`.
  - É um `POST https://api.elevenlabs.io/v1/speech-to-text` multipart com `file` e `model_id`, e o cabeçalho `xi-api-key`.
  - Os segundos vêm de `audio_duration_secs` ou do `end` da última palavra. O custo é `custoDeAudio`, sem mínimo.
  - 401 de cota ou 402 dá sem crédito, e o resto segue as regras de hoje.
- `ia/instrucoes.ts`: `DadosInstrucoes.falar?: boolean`. Com `true`, o `BLOCO_FALA` entra por último.
- `ia/ferramentas.server.ts`: `criarFerramentas({ ..., falar?: boolean })`. No modo fala, `responder` recebe `{ fala: 1..1000, textos?: 0..2 de até 500 }`, e a descrição muda.
  - O esquema é escolhido em tempo de execução e tipado como `z.ZodType<{ bolhas?: string[]; fala?: string; textos?: string[] }>`. `FerramentasNina` continua um tipo só.
- `ia/historico.server.ts`: o áudio de origem `nina` entra como o `transcricao` aparado, sem marcador.
- `ia/responder.server.ts`:
  - `export type RespostaAudio = { tipo: "audio"; id: string; transcricao: string; midia_caminho: string; midia_mime: string; midia_tamanho: number; midia_duracao_s: number | null }`;
  - `export type RespostaRodada = { texto: string } | RespostaAudio`;
  - o `concluir(rodadaId, respostas: RespostaRodada[], chamadas, passos)` não muda os erros de hoje.
  - **Ordem:**
    1. depois da conferência do áudio sem texto, `lerConfigVoz` + `vozEmUso` + `deveFalar` decidem o modo (um erro aqui leva ao texto);
    2. com fala, as instruções e as ferramentas vão no modo fala, e o prazo da IA cai em `RESERVA_FALA_MS` se ainda sobrarem `MIN_TEMPO_IA_MS`;
    3. com `fala` válida, `falar(fala, { vozId, fimEm: fimEm − 2 s, rodadaId, conversaId })`;
    4. no sucesso, `id = crypto.randomUUID()`, `enviarArquivo(caminhoMidia(conversa, id), bytes, MIME_FALA)`, e o `concluir` recebe `[áudio, ...textos]`;
    5. na falha (ou se a gravação no bucket falhar), o `concluir` recebe `bolhasSemFala(fala, textos)`.
  - O texto final sem a ferramenta, a passagem para humano e o limite de passos seguem como hoje.

### C2: servidor da Configuração (depois do `types.ts`)

As funções (`configuracao.functions.ts`) e a assinatura das lógicas são escritas pela sessão principal no passo B. A C2 escreve os corpos e os testes.
```ts
listarVozes({ data: {} })               → ResultadoListarVozes   = { ok: true; vozes; atual } | SemAcesso | FaltaChave | FalhaVozes
escolherVoz({ data: { vozId } })        → ResultadoEscolherVoz   = { ok: true; voz: VozEscolhida } | SemAcesso | FaltaChave | FalhaVozes | { ok: false; erro: "erro_ao_gravar"; mensagem }
salvarModoVoz({ data: { modo } })       → ResultadoSalvarModoVoz = { ok: true; modo } | SemAcesso | { ok: false; erro: "erro_ao_gravar"; mensagem }
revalidarChaveIA({ finalidade: "voz" }) → igual a hoje + no ok: voz: "ok" | "nao_encontrada" | "sem_voz"
```
- A entrada é lida com mensagens genéricas: "Pedido inválido: voz." (fora de `VOZ_ID`) e "Pedido inválido: modo." (fora de `MODOS_VOZ`).
- As lógicas (`acoes.server.ts`) seguem o molde de `salvarRitmoLogica` e `listarModelosTranscricao`.
  - `membroAdmin` vem primeiro, e sem admin a resposta é `sem_acesso` sem pedido. Depois, `lerChaveGuardada("voz")`.
  - O `listarVozesLogica` não grava nada e devolve `atual` lido do banco.
  - O `escolherVozLogica` confere a voz na ElevenLabs, grava `voz_id`, `voz_nome` (o nome da ElevenLabs) e `voz_erro = null`, e só depois audita.
  - O `salvarModoVozLogica` não fala com a ElevenLabs.
  - As duas lógicas que gravam auditam `voz_alterada` só depois de gravar.
- O banco (`banco.server.ts`) segue o molde de `gravarRitmo`:
  - `lerConfigVozTela(): Promise<{ modo; voz: VozEscolhida | null; erro: "voz_nao_encontrada" | null }>`;
  - `gravarVoz(voz): Promise<VozEscolhida | null>` (o anterior);
  - `gravarModoVoz(modo): Promise<ModoVoz | null>`;
  - `gravarErroVoz(vozId, erro | null)`.
  - Toda escrita pede `.select("id")` e trata 0 linhas como falha.

### C3: tela da Configuração e camada de dados
- `dados/configuracao.ts`:
  - `AcoesConfiguracao` ganha `listarVozes(): Promise<ResultadoListaVozes>` (sem reler), `escolherVoz(id): Promise<ResultadoConfiguracao<{ voz: VozEscolhida }>>` e `salvarModoVoz(modo): Promise<ResultadoConfiguracao<{ modo: ModoVoz }>>`. As duas últimas usam `chamar("configuracao", …)`.
  - `revalidarChave` continua, e a tela passa a ler `voz`.
  - O `ServidorConfiguracao`, o `SERVIDOR_CONFIGURACAO` e a versão exemplo ganham o mesmo, com reducer, `AcoesExemplo`, `AcaoExemplo` e `ProvedorExemplo`.
- `COLUNAS_CONFIGURACAO` ganha as 4 colunas. O `Configuracao` (`exemplo/tipos.ts`) ganha `voz_resposta`, `voz_id`, `voz_nome` e `voz_erro`. O exemplo começa com `quando_audio` e sem voz.
- `leitura.ts`:
  - `LeituraV` ganha `modo: ModoVoz`, `voz: VozEscolhida | null` e `aviso: "sem_credito" | "invalida" | "voz_nao_encontrada" | "sem_voz" | null`, nesta prioridade.
  - `lerVoz({ chaves, configuracao }, admin)`. O `ok` vale com a chave ativa, a voz escolhida e sem `voz_erro`.
  - `LeituraE` ganha `viaVoz`, feita pela sessão principal no passo B (P14).
- Textos do aviso do cartão Voz (`AvisoCartao`):
  - "Sem crédito na ElevenLabs. A Nina está respondendo em texto até a conta ser recarregada."
  - "Chave inválida. A Nina está respondendo em texto: troque a chave da ElevenLabs."
  - "A voz escolhida não existe mais na conta. Escolha outra; até lá, a Nina responde em texto."
  - "Escolha a voz da Nina. Sem voz, ela responde em texto."
- Modo (grupo "Responder em áudio"): "Quando o lead manda áudio", "Sempre" e "Nunca". O aviso de sucesso é "Modo salvo.", e o de voz salva é "Voz salva.".
- `Fluxo` com o tipo `vozes`: título "Escolher a voz da Nina" e subtítulo "Ouça e escolha a voz que a Nina usa nos áudios.".
  - Usa a `ListaDeVozes` e o botão "Salvar a voz". O fim é o mesmo do `usarModelo`.
  - No fluxo `voz`, o ok da chave ganha a ação "Escolher a voz", que segue para essa lista, como o `motor` segue para os modelos.
- Saúde e "Conferir tudo" com 5 peças (P13):
  - os textos dizem "cinco peças";
  - a voz é conferida por `revalidarChave("voz")`, e sem chave o passo é neutro e não para;
  - a escuta via voz reaproveita a resposta da voz;
  - remover a voz zera a conferência.
- `CartaoEscuta`: o ramo `viaVoz`, com "Ativa, usando a chave da voz", "Quem transcreve: ElevenLabs, com a chave da voz" e o botão "Usar uma chave só para áudio".
  - O diálogo e o aviso de remover a escuta dizem quando a voz passa a transcrever. O de remover a voz diz quando os áudios voltam a ir para a equipe.

### C4: onboarding
- `BlocoOk` ganha a prop opcional `extra?: ReactNode`, entre a `linha` e as ações. Sem ela, nada muda.
- `dados/onboarding.ts`: `ServidorOnboarding` e `DadosOnboarding` ganham `listarVozes()` e `escolherVoz({ vozId })`.
  - No banco, `escolherVoz` passa por `aposServidor(queryClient, CHAVES.configuracao, …)`, e `listarVozes` é direto.
  - Na memória, as duas são opcionais e vêm com `NAO_LIGADO` por padrão.
  - O `Onboarding.tsx` (`SERVIDOR`) as liga às funções de servidor.
- `EtapaVoz`, na fase `ok`:
  - um bloco "Escolha a voz da Nina" com a `ListaDeVozes` (`carregar = dados.listarVozes`);
  - escolher marca a voz (rascunho), com `valor` = a marcada e, de início, a `atual` da lista;
  - o "Próximo" chama `escolherVoz({ vozId })` uma vez quando a marcada mudou, com `ocupada` na linha, e anuncia "Voz escolhida: <nome>." antes do voo;
  - uma falha da lista ou da gravação aparece dentro do bloco, sem derrubar o "Chave aceita";
  - "Trocar chave" esquece a lista e para a prévia;
  - "Próximo" e "Fazer depois" seguem iguais.
- O CSS aumenta a altura do cartão sob o palco quando há lista, como o `data-fase='qr'`.

### C5: Dashboard e Chat
- `porTipo.fala` em `CustoBanco`, `lerCustoBanco` (a chave ausente vira 0), `CustoPeriodo`, `numerosDoBanco` e `montarCusto`.
  - O gerador do exemplo põe `falaMicro: 0` e não chama o `rng` a mais.
  - O `Resultado.tsx` ganha a linha `<th scope="row">voz da Nina</th>`.
- Na `Bolha` (`Audio`), com origem `nina`, o rótulo vira "O que a Nina falou" e o prefixo de leitor vira "Texto falado: ". Na `AbaMidias`, a origem nina também troca o prefixo.
- Os comentários de `Ficha.tsx` dizem "respostas, transcrições e fala".

## 3. Tasks

| Task | Tipo | Arquivos | Aceite (o agente roda e dá sim/não) |
|---|---|---|---|
| F1 | Fundação (banco) | `scratchpad/sql/A-enums.sql`, `B-estrutura.sql` e `C-precos.sql`; o revisor só lê | O revisor confere 4 pontos: só acrescenta; o `concluir_rodada` antigo e o novo dão o mesmo resultado para itens `{texto}`, inclusive vazio, não-objeto e `tipo` desconhecido; nenhuma linha atual viola os checks; e o `dashboard_custo` só ganha `fala`. Ele aponta cada falha com a linha. |
| F2 | Fundação | `servidor/vozes-elevenlabs.ts`, `servidor/chave-elevenlabs.ts` (exports) e `src/test/v2-vozes-elevenlabs.test.ts` | Há um teste para cada regra do contrato F2. Entre eles: a URL e o `page_size` da 1ª página, o `next_page_token` da 2ª, o corte em 3 páginas, o cabeçalho `xi-api-key` sem `Authorization`, a voz sem id ou com id fora do formato pulada, a ordem, a prévia `pt-BR` e a recusa de `http:`, o 404 da conferência, o 401 sem permissão e a chave nunca no `JSON.stringify` do resultado (nem quando o corpo a ecoa nos nomes). O `v1-chave-elevenlabs.test.ts` e os testes de voz do `configuracao.server.test.ts` continuam verdes. tsc 0. |
| F3 | Fundação | `mensageria/ia/fala.ts` e `mensageria/ia/fala.test.ts` | Cobre: `deveFalar` (os 3 modos × voz × chave × entradas); `bolhasSemFala` (fala longa com 2 textos dá 3 bolhas com os 2 textos inteiros, e sem textos parte em até 3); `duracaoOgg` num OGG montado no teste (2 páginas, pre-skip 312, granule 48000×7 + 312 dá 7), no lixo, no arquivo cortado e no vazio (dá `null`); e `caracteresDe("ação 😀")` = 6. tsc 0. |
| F4 | Fundação | `onboarding/lista/SeletorVoz.tsx`, `SeletorVoz.module.css`, `lista/index.ts` e `src/test/v3-seletor-voz.test.tsx` | Cobre: as setas mudam a voz marcada e o foco; o clique chama `aoMudar` uma vez; "Ouvir" toca e para a anterior (com dublê de `HTMLMediaElement.prototype.play/pause`); desmontar para a prévia; `desligado` desliga tudo; o "Mostrar mais" de 6 em 6; o texto de `atual` fora da lista; a lista vazia com "Atualizar a lista"; a resposta velha ignorada em `reactStrictMode`; e `sem_sessao` com "Entrar de novo". tsc 0, sem `useExemplo`, `.from(` nem `.rpc(`. |
| B | Fundação (sessão principal, depois do `types.ts`) | junta F2 a F4; `configuracao.functions.ts` (3 funções) e as assinaturas das lógicas; `lerEscuta` com `viaVoz`; o ramo da escuta em `dashboard/dados/montar.ts`; os erros de tsc do `types.ts` novo | tsc 0 e a suíte inteira verde. |
| C1 | Construção | contrato C1 e os testes de `mensageria/ia/` (`responder`, `transcrever`, `historico`, `modelo`, e novos `falar.test.ts`/`custo.test.ts`) | Ver "Aceite da C1". |
| C2 | Construção | contrato C2 e os testes `configuracao.functions`, `acoes.server` e `banco.server` | Ver "Aceite da C2". |
| C3 | Construção | contrato C3 (`plataforma/configuracao/*`, `dados/configuracao.ts`, `dados/colunas.ts`, `exemplo/*`) e os testes `t3`, `c5`, `v1-voz-dados`, `d1-sem-pendencias`, `t0-exemplo` | Ver "Aceite da C3". |
| C4 | Construção | contrato C4 (`onboarding/voz/EtapaVoz.tsx`, `lista/CartaoLista.tsx`, `Lista.module.css`/`estilos.ts`, `dados/onboarding.ts`, `Onboarding.tsx`) e os testes `v1-etapa-voz`, `c8`, `q1` | Ver "Aceite da C4". |
| C5 | Construção | contrato C5 (`dados/dashboard.ts`, `dashboard/dados/*`, `versoes/final/Resultado.tsx`, `comum/Bolha.tsx`, `contatos/AbaMidias.tsx`, `chat/Ficha.tsx`) e os testes `d0-*`, `d5-bolha` e `t0-comum-b` | `lerCustoBanco({total:1}).porTipo` = `{resposta:0, transcricao:0, onboarding:0, fala:0}`. A soma das linhas dá o total quando o dublê tem fala. Os números do exemplo de antes não mudam (o mesmo `d0-painel-dados`). O áudio com origem nina mostra "O que a Nina falou", e o do lead continua com "Transcrição da Nina". tsc 0 e a suíte verde. |

**Aceite da C1:**
- `falar`, com cada linha da regra:
  - URL, corpo e cabeçalho;
  - `sem_tempo` e `recusada` sem fetch;
  - as 2 marcas da chave;
  - `voz_erro` gravado e limpo;
  - a linha de custo com `caracteres` e `por_mil_caracteres`;
  - a repetição de 429 e 5xx;
  - a chave nunca no resultado nem num erro.
- `custoDeFala`: sem linha, coluna nula e valor.
- Transcrição com a ElevenLabs:
  - entra só sem a chave de áudio e sem cérebro que transcreve;
  - vai em multipart, com `model_id` e sem `Authorization`;
  - o custo é por minuto;
  - o 401 de cota é `sem_credito`.
- Rodada no modo fala:
  - sem voz, com `nunca` ou sem chave, as instruções e a ferramenta são as de hoje, sem `BLOCO_FALA`;
  - com `quando_audio` e entrada de áudio, `falar` é chamado com a `fala`, e o `concluir_rodada` recebe o item de áudio (caminho `<conversa>/<id>`, `id` igual, mime `audio/ogg`) seguido dos textos;
  - a falha de `falar`, o erro no bucket e `sem_tempo` levam ao `concluir` com `bolhasSemFala`;
  - o prazo da IA cai 6 s no modo fala e não desce de 10 s;
  - o histórico mostra o áudio da Nina sem "[áudio]".
- tsc 0 e a suíte inteira verde.

**Aceite da C2:**
- Sem admin, as 3 funções dão `sem_acesso` com 0 fetch.
- `listarVozes` devolve `atual` da tabela e não grava.
- `escolherVoz`:
  - confere na ElevenLabs e grava o nome que veio de lá;
  - o 404 dá `voz_nao_encontrada` e não grava;
  - a auditoria vem só depois da gravação.
- `salvarModoVoz` recusa o modo fora da lista na entrada.
- `revalidarChaveIA("voz")`:
  - com voz: 2 pedidos, e `voz_erro` gravado ou limpo;
  - sem voz: 1 pedido e `voz: "sem_voz"`.
- As entradas inválidas são recusadas antes da lógica.
- tsc 0 e a suíte verde.

**Aceite da C3**, no exemplo e no banco:
- O cartão Voz com chave mostra o modo, a voz, os 4 avisos e os botões.
- Trocar o modo chama `salvarModoVoz` uma vez.
- "Escolher a voz" abre o fluxo `vozes` e salva com `escolherVoz`.
- O ok da chave leva à lista.
- A Saúde tem 5 nós, com textos e `aria-label`, e o 5º nunca fica em erro.
- O "Conferir tudo" chama `revalidarChaveIA({finalidade:"voz"})` quando há chave. O teste do `c5:835` é reescrito para afirmar isso.
- A escuta via voz aparece no cartão, na Saúde e no fio.
- Remover a voz zera a conferência.
- Tudo fica desligado no "Conferir tudo".
- tsc 0 e a suíte verde.

**Aceite da C4:**
- O "ok" busca a lista uma vez, inclusive no StrictMode.
- As setas e o clique só marcam a voz, sem chamar o servidor.
- O "Próximo" com uma voz nova chama `escolherVoz({ vozId })` uma vez e só depois voa. Com a mesma voz, ou sem voz, não chama. Se a gravação falhar, não avança.
- A falha da lista não tira o "Próximo".
- "Trocar chave" esquece a lista.
- "Próximo" continua com `rolarAteEMedir("disco-mira", { bloco: "center" })` e o pouso.
- Quem volta com a chave vê a lista.
- Os literais de `ServidorOnboarding` nos testes são completados.
- tsc 0 e a suíte verde.

## 4. Execução

- **Agora, em paralelo:**
  - F2, F3 e F4, cada uma com 1 escritor (opus, high) numa worktree solta própria (`/tmp/wt-vozuso-<task>`), seguido de 1 revisor (opus, high) que lê o diff contra o contrato;
  - o revisor do SQL da F1 (opus, max).
- **Depois, em sequência.** Os tipos do banco travam B e a construção.
  1. As 3 migrations vão ao agente do Lovable, com o OK do Davi e os ids confirmados.
  2. `git fetch` e a worktree base nova a partir da `origin/main`, juntando F2, F3 e F4.
  3. B, pela sessão principal.
- **Depois, em paralelo:**
  - C1 a C5, cada uma numa worktree com a base B, porque os arquivos não se cruzam;
  - C1 a C4 com opus medium, e C5 com sonnet medium.
- **Sessão principal:**
  - juntar tudo e rodar o tsc, a suíte e o build;
  - tirar prints no vite dev em 127.0.0.1, com OK do Davi, em 1440 e 390 px (e 360 px no fio): cartão Voz, fluxo de vozes, Saúde com 5 nós, etapa Voz com a lista, áudio da Nina no Chat e a linha do Dashboard.
- **Revisão final, em paralelo:**
  - banco + mensageria + servidor (opus, max);
  - Configuração + onboarding (opus, xhigh);
  - Dashboard + Chat (opus, xhigh).
  - Depois, 1 corretor (high) e a checagem só do corrigido (medium).
- **Entrega:**
  - copiar para `/work/fresh-start`, conferindo antes os arquivos que outras sessões mudaram;
  - atualizar "Depois do remix" no `CLAUDE.md` (dados iniciais: a migration de preços);
  - commit só com ordem literal do Davi;
  - publicar, com OK;
  - teste pelo caminho real com o celular do Davi: escolher a voz na Configuração publicada, e um áudio do lead respondido em áudio;
  - conferir por SELECT a mensagem e a linha de custo.
- **Agentes:** nunca usam MCP, ssh, docker, a rede nem git que grave. Também não usam Artifact, SendUserFile, SendMessage, WebFetch nem WebSearch. Todo prompt termina com `acoes_com_efeito`, e os transcritos são conferidos com jq.
