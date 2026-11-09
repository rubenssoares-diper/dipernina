# Spec: passo do QR code na Z-API e na Evolution

Pedido do Davi (02/11/2026): "quando a pessoa escolher z-api ou evolution, tem um passo a mais que é mostrar o QR code pra conectar o telefone". As perguntas foram fechadas com "ok" no mesmo dia.

## 1. Decisões

**Do Davi:**
1. **O QR expira.** O QR se renova sozinho a cada 20 s, 3 vezes, e o app pergunta a cada 3 s se o celular conectou. Ao conectar, a tela segue sozinha, sem botão "Já li". Depois de 3 QRs sem leitura (~1 min), a renovação para e aparece "O QR code expirou", com o botão "Gerar outro QR code".
2. **Gravar e pular.** Nada é gravado até o celular conectar, e o passo não pode ser pulado. Quem fechar a tela no meio volta para os campos vazios e cola tudo de novo. Se o número já tiver lido o QR, o "Conectar" vai direto para o "Conectado".
3. **Configuração.** O QR aparece em dois lugares:
   - na troca de WhatsApp (Fluxo), como o mesmo passo do onboarding;
   - no conserto do número caído: "Já li o QR code, conferir agora" vira "Mostrar o QR code". O QR aparece no próprio cartão, com os dados guardados, sem colar nada.
4. **Celular.** O QR aparece também no celular. Em telas de até 600 px, vem a frase "Se o número é deste celular, abra esta tela no computador para ler o QR code." O código de 8 letras (pareamento por número) fica para depois.

**Premissas:**
- O passo só aparece quando o "Conectar" volta `instancia_desconectada` num gateway de QR. Instância já conectada vai direto para o "Conectado", como hoje. A Meta e a Zernio não mudam.
- Quem pede o QR é o servidor, e só para o admin (`membroAdmin`). `pedirQr` nunca grava no banco: quem grava continua sendo `salvarConexao` (onboarding e troca) ou `conferirConexao` (conserto). Não há migration nem pacote novo.
- Cada pedido confere a situação primeiro (o mesmo `validarConexaoLogica` de hoje) e só depois pede o QR. Se o QR chega dizendo "já conectado", a resposta é "sem QR", e a próxima consulta pega a conexão.
- A imagem é a que o provedor devolve. Só passa `data:image/(png|jpeg);base64,…` de até 300 KB. Base64 sem o prefixo vira png. Qualquer outra coisa vira "sem QR". Na Evolution o QR sai na cor do servidor dela (verde, por padrão).
- Z-API: o QR vem de `/qr-code`, cujo exemplo na doc é `{value:"data:image/png;base64,…"}`. Se a resposta não trouxer imagem nem `challenge`, o mesmo pedido tenta `/qr-code/image` (a doc diz "imagem base64 para um componente de imagem"). O teste real confirma qual dos dois vale (achado 3 do R0).
- Passkey da Z-API (`{challenge}`, rpId whatsapp.com): o app não consegue concluir. A tela manda concluir pela Z-API, com a extensão Z-API Connector, e segue consultando por até 10 min (o `timeout` do challenge).
- Os campos colados continuam só nos `<input>`. No onboarding, o passo guarda num ref os valores lidos no "Conectar" e apaga esse ref no sucesso, no "Corrigir os dados" e ao desmontar.
- O texto das instruções muda conforme a versão do WhatsApp ("Dispositivos conectados" ou "Aparelhos conectados"). O Davi confere no teste real.
- **Fica fora:** o código por número; avisar por e-mail quando o número cai; criar a instância na Evolution; a cor do QR; mudar o rótulo da conexão ("Instância …").

**Fatos das APIs** (doc oficial e código da Evolution, conferidos em 02/11/2026):
- **Z-API:**
  - `GET /instances/{id}/token/{token}/qr-code` com `Client-Token` devolve `{value:"data:image/png;base64,…"}`, ou `{challenge:{…}}` no celular com passkey.
  - A doc: "o QR é invalidado a cada 20 s"; chamar a cada 10–20 s; depois de 3 chamadas sem leitura, parar e mostrar um botão.
  - `/status` responde `{connected, error}`.
- **Evolution:**
  - `GET {base}/instance/connect/{instância}` com `apikey`. Em "close", ela começa a conexão, espera 2 s e devolve `{pairingCode, code, base64, count}`. Em "connecting", devolve o QR atual. Em "open", devolve `{instance:{instanceName,state:"open"}}`. Em falha interna, devolve `{error:true,message}`.
  - `qrTimeout` 45 s; `QRCODE_LIMIT` padrão 30 (depois disso, "refused").

## 2. Contratos (o corpo é escrito na execução)

`src/features/servidor/qr-conexao.ts` (puro, como `conexao.ts`, que não muda):
```ts
export const GATEWAYS_QR = ["zapi", "evolution"] as const;
export type GatewayQr = (typeof GATEWAYS_QR)[number];
export type PedidoQr = "qr" | "situacao";
export type EntradaQr = { gateway: GatewayQr; campos: Record<string, string>; pedir: PedidoQr };
export type ResultadoQr =
  | { ok: true; conectado: true; rotulo: string }
  | { ok: true; conectado: false; qr: string | null; passkey: boolean }
  | { ok: false; erro: ErroConexao; campo?: string; mensagem: string };
export function ehGatewayQr(g: string): g is GatewayQr;
export function lerEntradaQr(entrada: unknown): EntradaQr; // erro genérico, sem valor da entrada (mesmos limites de lerEntradaConexao)
export function lerImagemQr(valor: unknown): string | null;
export function requisicaoQrZapi(c: CamposZapi): Requisicao;
export function mapearQrZapi(r: RespostaHttp, c: CamposZapi): ResultadoQr; // não-2xx: mapearZapi
export function requisicaoQrEvolution(b: BaseEvolution, c: CamposEvolution): Requisicao;
export function mapearQrEvolution(r: RespostaHttp, b: BaseEvolution, c: CamposEvolution): ResultadoQr; // não-2xx: mapearEvolution
export async function pedirQrLogica(e: EntradaQr, opcoes?: OpcoesValidacao): Promise<ResultadoQr>;
```
`pedirQrLogica`:
1. Roda `validarConexaoLogica`. Se der ok, devolve conectado com o rótulo. Se der outro erro que não `instancia_desconectada`, devolve o erro.
2. Com `pedir: "situacao"`, devolve `{conectado:false, qr:null, passkey:false}`.
3. Com `pedir: "qr"`, chama o QR com prazo próprio de 10 s. Tempo esgotado e rede viram as mensagens de tempo e de servidor fora do ar. Na Evolution, a falha de rede aponta o campo `serverUrl`.

`blindar` vale só no resultado de falha.

`src/features/mensageria/qr.server.ts` e `qr.functions.ts` (POST, `requireSupabaseAuth`, lógica por `import()` no handler):
```ts
export type ResultadoPedirQr = ResultadoQr | SemAcesso;
export type ResultadoPedirQrGuardada = ResultadoQr | SemAcesso | { ok: false; erro: "sem_conexao" | "nao_e_qr" | ErroLeitura };
pedirQrConexao({ data: EntradaQr }) → ResultadoPedirQr                         // campos da tela
pedirQrConexaoGuardada({ data: { pedir: PedidoQr } }) → ResultadoPedirQrGuardada // conexão ativa: conexaoAtiva() + camposGuardados()
```

Camada de dados:
- `dados/onboarding.ts`:
  - `ServidorOnboarding` e `DadosOnboarding` ganham `pedirQr(e: EntradaQr): Promise<ResultadoPedirQr>`. A falha da chamada sobe como rejeição, sem invalidar consulta.
  - Em `criarDadosOnboardingMemoria`, o padrão é `NAO_LIGADO("pedirQr")`.
- `dados/configuracao.ts`:
  - `EstadoQr = { conectado: boolean; qr: string | null; passkey: boolean }`.
  - `AcoesConfiguracao.pedirQr(gateway, campos, pedir)` e `pedirQrGuardada(pedir)` devolvem `ResultadoConfiguracao<EstadoQr>`. Elas não releem consultas. Em `sem_acesso`, o Eu é relido, como em `chamar`.
  - `ServidorConfiguracao` ganha `pedirQrConexao` e `pedirQrConexaoGuardada`.
  - No exemplo, as duas devolvem `conectado: true` na hora (a demo não inventa QR).

`src/features/onboarding/conexao/qr/useLeituraQr.ts`:
```ts
export const TEMPOS_QR = { vidaMs: 20_000, rodadas: 3, consultaMs: 3_000, repeteMs: 3_000, maxSemImagem: 10, falhasSeguidas: 3, passkeyMs: 600_000 } as const;
export type RespostaQr = { ok: true; conectado: boolean; qr: string | null; passkey: boolean } | { ok: false; erro: string; mensagem?: string; campo?: string };
export type EstadoLeituraQr =
  | { tipo: "carregando" } | { tipo: "qr"; imagem: string; rodada: number; desde: number }
  | { tipo: "passkey" } | { tipo: "expirado" } | { tipo: "conectado" }
  | { tipo: "erro"; titulo: string; texto: string; semSessao: boolean };
export function useLeituraQr(o: { ativo: boolean; pedir: (p: PedidoQr) => Promise<RespostaQr>; aoConectar: () => void }): { estado: EstadoLeituraQr; gerarOutro: () => void };
```
Regras:
- **Ao ligar:** pede `"qr"`.
- **Com QR na tela:** pede `"situacao"` a cada 3 s, sem empilhar pedido. A cada 20 s pede um QR novo, até a 3ª rodada. A rodada 3 vence em "expirado", e aí tudo para.
- **Sem imagem ainda:** pede `"qr"` de novo em 3 s. Isso não conta como rodada. Depois de 10 vezes vira erro.
- **Passkey:** só pede `"situacao"`, por até 10 min, e depois vira "expirado".
- **Conectado:** para tudo e chama `aoConectar` uma vez só.
- **Erros:**
  - Rejeição, `servidor_inacessivel` e `tempo_esgotado` contam como falha passageira. Na 3ª falha seguida, vira erro.
  - Outro `ok:false` vira erro na hora. A mensagem vem de `mensagemDoResultado` + `separarMensagem`.
  - Rejeição com a sessão encerrada (`sessaoTerminou`) vira `semSessao`.
- **`erro: "falha"`:** é a rejeição já traduzida pela camada da Configuração. Segue o mesmo caminho da rejeição: `sessaoTerminou`, depois passageira.
- **Mensagens próprias do passo:**
  - `sem_conexao`: "Não há um WhatsApp conectado para mostrar o QR code. Conecte um número de novo."
  - `nao_e_qr`: "Este WhatsApp não conecta por QR code."
  - `cifra_indisponivel`, `cifra_invalida` e `erro_ao_ler`: "Não conseguimos ler os dados guardados desta conexão. Cole os dados de novo."
  - 10 pedidos sem imagem: "O QR code não chegou. Tente de novo em instantes."
- **Ao religar:** o primeiro desenho já é "carregando" (sem efeito, ajustando o estado no render). Nunca aparece o estado da ligada anterior.
- **QR vencido sem QR novo:** se a renovação falhar ou vier sem imagem, o estado vira "carregando" até o QR novo chegar. A pessoa nunca fica com um QR vencido na tela.
- **Defesa extra:** a imagem passa de novo por `lerImagemQr` no navegador. A que não passa conta como "sem imagem".
- **`gerarOutro`:** recomeça da rodada 1.
- **`ativo: false` ou desmontar:** para tudo. Resposta velha é ignorada. Tem de funcionar com StrictMode (lição do `onboarding-onda1-estado`).

`src/features/onboarding/conexao/qr/PassoQr.tsx` (+ `PassoQr.module.css`, identidade Subido):
```ts
export function PassoQr(p: { estado: EstadoLeituraQr; gateway: GatewayQr; variante: "palco" | "cartao"; idTitulo: string;
  aoGerarOutro: () => void; acoes: ReactNode; aoEntrarDeNovo?: () => void }): JSX.Element
```
O que a tela mostra:
- **Título:** "Leia o QR code com o WhatsApp do celular" (h2 no palco, h3 no cartão, `tabIndex -1`). No palco, a linha de estado "Falta 1 passo" vem acima.
- **QR:** num quadro branco de ~232 px (~200 px no celular), com `alt` "QR code para conectar o WhatsApp". Uma barra fina corre os 20 s, sem animação com movimento reduzido.
- **Instruções:** "1. Abra o WhatsApp no celular do número que a Nina vai usar. 2. Toque em ⋮ (Android) ou em Configurações (iPhone) e depois em Dispositivos conectados. 3. Toque em Conectar dispositivo e aponte a câmera para o QR code."
- **Linha viva** (`aria-live=polite`): "Esperando a leitura. O QR code muda a cada 20 segundos."
- **Frase do celular:** só em telas de até 600 px.
- **Carregando:** "Gerando o QR code…"
- **Expirado:** o QR apagado, "O QR code expirou." e o botão "Gerar outro QR code".
- **Passkey:**
  - título: "O WhatsApp pediu a chave de acesso";
  - texto: "Este celular pede uma confirmação extra (passkey), que só a Z-API consegue concluir. Termine a conexão pelo painel da Z-API, com a extensão Z-API Connector. Esta tela segue sozinha quando o número conectar."
- **Conectado:** "Celular conectado. Salvando a conexão…"
- **Erro:** título e texto, com o botão "Tentar de novo" (`aoGerarOutro`). Se a sessão acabou, o botão vira "Entrar de novo".
- **Ações:** o `acoes` vai no pé.
- **Imagem guardada:** a última imagem (a que aparece apagada no expirado) zera quando o estado volta a "carregando".

`src/features/onboarding/lista/` (pasta comum com a sessão da Voz, mudança só de acréscimo):
- `dados.ts`: `Fase` ganha `"qr"`, que entra em `FASES_FECHADAS`, `FASES_SOB` e `FASES_PALCO`.
- `useValidacao.ts`:
  - `concluir` pode devolver `"qr"`;
  - `validar` aceita sair de `"qr"`, com o disco já montado, como sai de `"erro"`;
  - `reabrir` aceita `"qr"`.
- `CartaoLista.tsx`: `PalcoValidacao` ganha `qr?: ReactNode`, mostrado com `vis === "qr"`. O disco fica com o logo parado.
- `Lista.module.css`: `.lista.sob[data-fase='qr']` com a altura do passo, para a página ter espaço. Se precisar, `.val[data-vis='qr']` diminui o disco.

## 3. Telas

**Onboarding (`EtapaConexao.tsx`):**
- **Entrar no passo:** no `concluir` do "Conectar", `instancia_desconectada` num gateway de QR guarda `{gateway, campos}` no ref e devolve `"qr"`.
- **No palco:**
  - `qr` = `<PassoQr variante="palco" idTitulo="qr-titulo" acoes={"Corrigir os dados"}/>`;
  - `useLeituraQr` fica ativo com `fase === "qr"`;
  - `aoConectar` = `conectar()`, que lê os campos de novo e sai de `"qr"` direto para "verificando" e depois "ok". Se vier `instancia_desconectada` de novo, volta ao passo.
- **"Corrigir os dados":** `val.reabrir`, com os campos ainda preenchidos.
- **Foco e anúncio:** no passo, o foco vai para `qr-titulo` e o anúncio diz "Falta ler o QR code com o WhatsApp do celular." O expirado e os outros estados são anunciados pela linha viva do `PassoQr`, sem anúncio repetido da casca.
- **Volta aos campos:** depois de "Corrigir os dados", inclusive com movimento reduzido (o `reabrir` vai de "qr" direto para "form"), o foco volta ao campo vazio ou ao "Conectar".

**Configuração, troca (`Fluxo.tsx`):** o mesmo passo no palco do Fluxo.
- `pedir` = `acoes.pedirQr(gateway, campos, p)`. `aoConectar` = `validar()`, que aceita sair de `"qr"`.
- "Corrigir os dados" faz `val.reabrir`.
- O herói fica "carregando" durante o passo.
- O número antigo só é desativado quando o novo é salvo, como hoje.

**Configuração, conserto (`TelaConfiguracao.tsx`, `CartaoWhats.tsx`, `Saude.tsx`):**
- **O botão:** nos gateways de QR, com o número caído (`desconectada` sem ser manual, ou `conectando`), o `consW` vira "Mostrar o QR code". O contorno "Colar os dados de novo" continua.
- **O QR no cartão:**
  - a ação abre o `PassoQr variante="cartao"` no cartão, abaixo do aviso, com "Cancelar";
  - o cartão rola até a vista, e o foco vai para `cfg-qr-titulo`;
  - o botão da Saúde faz o mesmo;
  - `pedir` = `acoes.pedirQrGuardada(p)`.
- **Ao conectar:** `aoConectar` fecha o QR e chama `conferirWhats()`, que mostra o check. O QR também fecha sozinho se a conexão virar `conectada` pelo tempo real ou se o fluxo de troca abrir.
- **Atendente:** não vê o botão.
- **Textos:** os que mandam "ler o QR no painel da {curto}" passam a apontar para "Mostrar o QR code" (`dados.ts` `erroPadraoW`, `textos.ts`, `CartaoWhats.tsx`, `Saude.tsx`). Para o atendente, o texto continua sem botão: "Avise quem administra a conta."

## 4. Tasks

| id | etapa | o quê | arquivos | aceite (sim/não) |
|---|---|---|---|---|
| F1 | fundação | servidor + camada de dados | `servidor/qr-conexao.ts`, `mensageria/qr.server.ts`, `mensageria/qr.functions.ts` (novos); `plataforma/dados/onboarding.ts`, `plataforma/dados/configuracao.ts`; `src/test/q1-qr-servidor.test.ts` (novo) | `bunx vitest run src/test/q1-qr-servidor.test.ts` passa cobrindo: os 2 gateways × conectado / QR / sem imagem / passkey (Z-API) / `error:true` (Evolution) / 401 / 404 / tempo / rede / imagem inválida; `"situacao"` faz 1 chamada só; segredo nunca aparece no resultado; sem admin, `sem_acesso`; guardada sem conexão, `sem_conexao`; guardada Meta, `nao_e_qr`; nada grava no banco. Os testes de `dados` (`c8`, `c5`) e o `tsc --noEmit` passam |
| F2 | fundação | base de tela | `onboarding/lista/{dados.ts,useValidacao.ts,CartaoLista.tsx,Lista.module.css}`; `onboarding/conexao/qr/{useLeituraQr.ts,PassoQr.tsx,PassoQr.module.css}` (novos); `src/test/q2-qr-leitura.test.tsx` (novo) | o q2 passa com relógio falso: QR aos 0, 20 e 40 s e expirado aos 60 s; consulta a cada 3 s sem empilhar; conectado chama `aoConectar` 1 vez; 3 falhas passageiras viram erro e 1 definitiva vira erro na hora; passkey consulta e vence em 10 min; `gerarOutro` recomeça; desmontar para tudo; StrictMode. O `PassoQr` mostra cada estado com os textos da seção 2. `c1`, `c2`, `c8`, `t3` e o `tsc` passam |
| R0 | revisão | o diff de F1+F2 contra a seção 2 | — | lista de divergências, corrigidas antes de C1 e C2 |
| C1 | construção | onboarding | `onboarding/conexao/EtapaConexao.tsx`; `src/test/q3-qr-onboarding.test.tsx` (novo) | o q3 passa: a Z-API desconectada mostra o QR e as instruções; conectar chama `salvarConexao` de novo e mostra "Tudo certo"; "Corrigir os dados" volta com os campos; expirado e "Gerar outro"; passkey; a Meta com `instancia_desconectada` não abre o QR; a Evolution também abre o QR. Todos os testes do onboarding e o `tsc` passam |
| C2 | construção | Configuração | `plataforma/configuracao/{Fluxo.tsx,CartaoWhats.tsx,TelaConfiguracao.tsx,dados.ts,textos.ts,Saude.tsx,Configuracao.module.css}`; `src/test/q4-qr-configuracao.test.tsx` (novo); ajustes em `t3-configuracao.test.tsx` e `c5-configuracao-banco.test.tsx` onde esperam "Já li o QR code" | o q4 passa: a troca para Z-API desconectada mostra o QR, conecta e fecha com "WhatsApp trocado…"; o número caído mostra "Mostrar o QR code" no cartão e na Saúde; o QR no cartão conecta e mostra "Conectado"; "Cancelar" fecha; a atendente não vê o botão; nenhum texto manda ao painel do provedor. Todos os testes da Configuração e o `tsc` passam |

## 5. Execução

- F1 e F2 rodam em paralelo, cada uma numa worktree (`/tmp/wt-qr-f1`, `/tmp/wt-qr-f2`). Os arquivos não se cruzam, e F2 usa só os tipos da seção 2.
- A sessão principal junta as duas em `/tmp/wt-qr` e roda o R0.
- C1 e C2 rodam em paralelo depois do R0, em worktrees próprias. Depende de cada uma: só o `PassoQr` e o `useLeituraQr`.
- A sessão principal junta tudo e roda o `tsc`, todos os testes e o build. Depois tira os prints em 1440 e 390 px:
  - onboarding: QR, expirado, passkey e celular;
  - troca;
  - cartão.
- Por fim vem a revisão final (front e servidor), o corretor e a checagem.
- **Arquivos em comum** com a sessão da Voz: `lista/`, `dados/onboarding.ts`, `dados/configuracao.ts`, `configuracao/` e os testes `t3` e `c5`. Antes de copiar para `/work/fresh-start`, a sessão principal avisa a sessão da Voz e aplica por Edit, sem sobrescrever.
- **Teste real** (Davi, depois do push, com OK): Z-API e Evolution com o celular dele, nas 3 telas.

## 6. Resultado

Em 02/11/2026 o código ficou pronto, revisado e copiado para `/work/fresh-start`, sem commit. A conferência foi feita numa worktree limpa sobre `1b6dab7`: tsc limpo, 2.848 testes (111 arquivos, 172 novos) e build sem mudar arquivo.

**Execução (11 agentes):**
- F1 e F2 (fundação), mais o R0: 8 achados, dos quais 7 foram corrigidos pela FX.
- C1 e C2 (construção).
- Revisão final com 3 revisores (onboarding, Configuração, servidor): 12 achados, corrigidos por 1 corretor e conferidos pela checagem.
- Os transcritos foram auditados depois de cada workflow e saíram limpos. Dois desvios de processo, sem efeito:
  - o C1 editou o arquivo dele com um script python dentro da própria worktree;
  - o FX criou um arquivo vazio no scratchpad da sessão principal, que foi apagado.

**O que mudou além da seção 3, por decisão de revisão:**
- O aviso do cartão não muda ao abrir e fechar o QR (o `role="alert"` não é relido). A frase que aponta o botão fica num `<p>` à parte, só para o admin.
- A frase da queda virou "Falta ler o QR code de novo para a Nina voltar a atender.", que serve também para a atendente.
- `textoFalhaAcao("instancia_desconectada")` ignora a frase do servidor, que mandava ao painel do provedor.
- Com o QR aberto no cartão, a Saúde esconde "Mostrar o QR code" e desliga o "Conferir tudo".
- O QR que fecha sozinho porque a conexão voltou (tempo real) dá o mesmo retorno do conectar: o check, o aviso e o foco.
- O PassoQr ganhou o `nivel` opcional; no Fluxo o título é h3.
- Ao entrar no passo, a página rola até o passo inteiro. Na renovação do QR, o vencido sai da tela ("carregando") até o novo chegar.

**Prints:**
- 21 cenas do app de verdade em 1440, 1366 e 390 px, mais o "antes" de cada tela.
- O QR dos prints é uma imagem de teste, que não lê no celular.
- O kit, as cenas e os PNGs ficaram no scratchpad da sessão d2a6a874.

**Não testado pelo caminho real:**
- a Z-API e a Evolution de verdade com um celular (decide entre `/qr-code` e `/qr-code/image`, e o texto das instruções do WhatsApp);
- a passkey;
- o webhook de conectado chegando com o QR aberto na Configuração.

Isso fica para o teste do Davi depois do push, com OK.

**Fora desta entrega (seção 1):** o código por número, o aviso por e-mail e a repetição de `lerConexaoAtiva` em `qr.server.ts`. Criar a instância na Evolution entrou depois (seção 7).

## 7. Criar a instância da Evolution pelo app

Pedido do Davi (02/11/2026, depois do push 23ae403): "quando eu vou conectar a evolution, ela pede o nome da instância antes, eu quero criar direto por ali". "ok" nas 2 recomendações.

**Decisões do Davi:**
1. O nome da instância vira opcional, com "nina" de padrão. Se a instância já existe no servidor, a Nina usa ela; se não existe, cria.
2. Quando o app cria a instância, ele guarda só a chave própria dela. A chave global serve só para criar e conectar. Com uma instância que já existia, o app guarda a chave colada, como hoje.

**Fatos do código da Evolution** (conferidos em 02/11/2026):
- `POST {base}/instance/create` só aceita a chave global (`AUTHENTICATION_API_KEY`); a chave de instância volta 401.
- O corpo é `{instanceName, token?, qrcode, integration, ...ajustes}`. Sem `token`, a Evolution gera um UUID e devolve em `hash`.
- Com `qrcode: true`, a criação espera 5 s e devolve o QR.
- O nome em uso volta 403 já na entrada da rota (`instanceLoggedGuard`, "This name … is already in use."), antes de criar.
- O 400 é a falha de dentro da criação, que chama `deleteInstance(nome)` e apaga a instância por inteiro (sessão, mensagens e registro). Por isso o app só manda criar depois de um 404 de "does not exist" no `connectionState` daquele nome. Num 403 (outro "Conectar" criou antes), o app confere a instância de novo e segue com ela, sem nunca criar de novo.

**Premissas:**
- **Onde vale:** no onboarding e na troca da Configuração (os mesmos campos de `PROVS.evolution`).
- **Quem cria:** só o "Conectar" (`salvarConexao`). A consulta do QR, o conserto e o "Conferir" nunca criam.
- **Como a instância nasce:** `integration: "WHATSAPP-BAILEYS"`, `qrcode: true`, `groupsIgnore: true` (a Nina já ignora grupo), `rejectCall`, `alwaysOnline`, `readMessages`, `readStatus` e `syncFullHistory` falsos.
- **O token próprio:** HMAC-SHA256 de `base + "\n" + nome`, com uma chave derivada (HKDF) da `SUPABASE_SERVICE_ROLE_KEY` (salt "nina-evolution", info "token-instancia-v1"), em base64url. Ele se refaz a qualquer hora, sem gravar nada antes de o celular conectar (decisão 2 da seção 1).
- **A chave guardada:**
  - no salvar, se o token próprio abre o `connectionState` da instância, é ele que fica guardado;
  - se o token é recusado (401 ou 403: a instância é de antes), fica a chave colada;
  - na dúvida (5xx, 429, 404, rede ou tempo), nada é salvo e a tela pede para tentar de novo, para a chave global nunca ficar numa instância que a Nina criou (revisão da seção 7).
- **O nome:** só letras, números, "-" e "_", até 40 caracteres. Vazio vira "nina".
- **O app nunca apaga instância no servidor da pessoa.**
- **Erros:** chave de instância num nome que não existe → "Para criar a instância, use a chave global do servidor. É a AUTHENTICATION_API_KEY, no .env da Evolution. Se a instância já existe, informe o nome dela." (campo `apiKey`). Falha do servidor ao criar → servidor_inacessivel no campo `serverUrl`.
- **A criação tem prazo próprio de 20 s.**
- **Configuração:**
  - na troca, o erro mostra a frase do servidor (o título na 1ª frase, o resto no campo marcado), e o texto fixo do gateway fica só para o exemplo;
  - no "Colar os dados de novo" de uma Evolution, o nome da instância atual já vem preenchido, para o nome vazio não criar uma "nina" a mais (o app nunca apaga instância). A troca para outra conexão não preenche.

**Contratos:**
- `servidor/conexao.ts`:
  - `INSTANCIA_PADRAO = "nina"` e `nomeInstancia(bruto): string` (vazio vira "nina"; o formato só é conferido para criar);
  - `OpcoesConexao = OpcoesValidacao & { criarEvolution?: { token(base, nome): Promise<string> } }`, recebido por `validarConexaoLogica`;
  - `requisicaoCriarEvolution(b, nome, apiKey, token)` e `mapearCriarEvolution(r, c)`. Criada a instância, o mapeador devolve `instancia_desconectada`, e a tela segue para o QR (a frase de "criada" não aparece na tela).
- `servidor/qr-conexao.ts`: o nome vazio vira "nina" (nunca cria).
- `mensageria/nucleo/token-evolution.server.ts`: `tokenDaInstanciaEvolution(base, nome)`, que lança `cifra_indisponivel` sem a variável.
- `mensageria/gateways/evolution/chave.server.ts`: `camposParaGuardarEvolution(campos, opcoes)` devolve `{ok:true, campos}` (o nome efetivo e a chave a guardar) ou a falha passageira (nada é salvo).
- `mensageria/configuracao.server.ts`: duas linhas. O `salvarConexaoLogica` passa o `criarEvolution` e, na Evolution, troca os campos pelos de `camposParaGuardarEvolution` antes do `montarConexao`.
- `onboarding/lista/dados.ts`, campos da Evolution:
  - "Nome da instância (opcional)", placeholder "nina", ajuda: "Vazio usa a “nina”. Se a instância não existir no servidor, a Nina cria (com a chave global).";
  - na chave, o placeholder "Cole a chave global do servidor" e a ajuda "A chave global do servidor (AUTHENTICATION_API_KEY, no .env da Evolution). Para uma instância que já existe, a chave dela também serve.";
  - o 2º passo da validação vira "Conferindo ou criando a instância".

**Aceite:**
- o teste novo `q5-evolution-criar.test.ts` cobre:
  - cria no 404 com o corpo e o token certos;
  - não cria quando existe (aberta ou fechada) nem sem a opção;
  - a chave de instância no create (401) dá a mensagem da chave global;
  - 5xx;
  - nome inválido;
  - token determinístico e diferente por nome e base;
  - a chave guardada (token próprio × colada);
  - o salvar da Evolution com nome vazio grava `id_externo` "nina";
- os testes atuais (`f2-conexao` e outros) passam, ajustados onde esperavam o nome obrigatório;
- tsc e build passam;
- prints da etapa da Evolution em 1440 e 390 px.

## 8. O número do WhatsApp e o logo que vira o QR

Pedido do Davi (02/11/2026, com o print do QR da Evolution funcionando): "Qual número que ele tá usando? Ele tem que pedir o número que eu vou conectar no WhatsApp" e "eu quero que o símbolo ali da evolution se transforme no QR code (o mesmo pra z-api)". "ok" nas 4 recomendações.

**Decisões do Davi:**
1. Campo obrigatório "Número do WhatsApp", o primeiro do formulário da Z-API e da Evolution. O número aparece no passo 1 do QR ("Abra o WhatsApp no celular do +55 11 98765-4321") e, depois de conectar, no lugar de "Instância …".
2. Onboarding e troca: se o QR for lido pelo celular de outro número, aviso "Este celular é do +55 21 …, não do +55 11 … que você informou", com "Usar o +55 21 …" e "Desconectar e ler de novo".
3. O círculo com o logo cresce no mesmo lugar e vira o quadro branco do QR. O logo fica no meio enquanto o QR é gerado, a barra dos 20 s fica na base do quadro e os 3 passos descem para baixo do título, centralizados. Quando o celular conecta, o quadro encolhe de volta no círculo e vira o check.
4. Conserto do número caído (Configuração): outro número não é aceito. O app desconecta o celular e pede o do número salvo; trocar de número é pelo "Trocar de WhatsApp".
5. (02/11, noite, depois do 371f53a; resposta "Sim, desconectar".) Quem sai do aviso de outro número sem escolher desconecta sozinho o celular errado. Isso vale para o "Corrigir os dados" no onboarding e na troca. Na troca, vale também para o "Cancelar", o X, o Esc e a saída da Configuração.

**Premissas aceitas no "ok":** o número salvo é o que o WhatsApp informa depois da leitura (sem essa informação, vale o digitado, sem conferir); o número não vai para a Evolution nem para a Z-API (na Evolution, ele faria pedir o código de 8 letras a cada QR); a conferência aceita o número com ou sem o 9 a mais, e sem código do país vale +55; instância já conectada no "Conectar" passa pela mesma conferência; conexão salva antes, sem número, ganha o número no conserto (e no "Testar").

**Premissas da decisão 5:**
- Só sai sozinho o celular que leu o QR desta tela. O "Conectar" achou a instância desconectada, ou o "Desconectar e ler de novo" tirou o celular anterior, e o outro número veio da leitura. Se a instância já estava conectada com outro número antes, o aviso aparece direto no "Conectar", e sair dele não desconecta, porque esse número pode estar em uso (a conexão no ar, por exemplo). Para esse caso fica o botão "Desconectar e ler de novo".
- Uma falha no salvar depois da leitura não muda isso, porque o "Tentar de novo" usa a mesma instância. Voltar ao formulário recomeça a conta, porque os dados podem mudar.
- O desconectar da saída não espera nem mostra a resposta, porque a pessoa já saiu do aviso, e a falha não aparece. O próximo "Conectar" da mesma tela espera esse desconectar terminar, e também o do botão, se a pessoa saiu com ele em curso. Assim ele não acha a instância ainda com o celular errado.
- Quem fecha e abre a troca de novo, ou volta à etapa, não espera. Isso é raro, porque os campos têm de ser colados de novo, e o pior caso é o aviso aparecer direto.
- "Usar o …" não desconecta nada, nem se a pessoa sair enquanto ele salva.
- Não cobre fechar a aba ou recarregar a página com o aviso aberto (o navegador não espera a chamada). Também não cobre o "Sair" do onboarding, porque a sessão termina antes da chamada.
- Também não cobre "Corrigir os dados" nos 450 ms em que o quadro volta ao círculo, depois da leitura e antes do salvar, porque o aviso ainda não apareceu.
- Código: `EtapaConexao.tsx` e `Fluxo.tsx` (`lidoAqui`, `soltando` e `soltarCelularErrado`); testes novos no `q3` e no `q4`.

**Premissas técnicas:**
- Nada muda no banco. O número (só dígitos, com o país) vai em `conexoes.parametros.numero`, e o `nome` da conexão na Z-API e na Evolution passa a ser só o número formatado, que o cartão do WhatsApp já mostra. Quando os dois batem, o `nome` usa o número como a pessoa digitou (com o 9) e `parametros.numero` guarda o que o WhatsApp informou.
- "Desconectar e ler de novo" tira o celular da instância, sem apagar a instância. Depois vem um QR novo.
- No conserto, quem compara é o `conferirConexaoLogica`, o mesmo do "Testar". Com outro número, ele desconecta o celular, grava `desconectada` com `ultimo_erro = "numero_diferente"` e devolve a recusa. Sem número salvo, regrava `nome` e `parametros.numero`.
- No cartão, todo QR que fecha porque a conexão voltou passa pela conferência: o `aoConectar` da leitura e também o fechamento automático (o webhook gravou "conectada" antes da próxima consulta do QR) chamam o `conferirWhats`. Com `numero_diferente`, o QR reabre pelo resultado da conferência (`desconectado` diferente de `false`), mesmo que a releitura da conexão ainda não tenha chegado (ele abre quando ela trouxer o número caído; sem ela em 8 s, a frase vai pelo aviso rápido). Com `desconectado: false` (o celular errado continua na instância), o QR não reabre: a frase vai pelo aviso rápido, porque a leitura veria a instância conectada e conferiria de novo, sem fim. O conserto reabre o QR sozinho no máximo 2 vezes seguidas; o "Mostrar o QR code" zera a conta. Quando o alerta do cartão já mostra a frase de `numero_diferente`, o QR reaberto não repete o aviso.
- Risco que fica: no conserto, entre a leitura com o celular errado e o desconectar (até ~3 s), o webhook já configurado pode receber mensagem desse celular. O receptor do webhook não muda aqui (é área da sessão das lacunas).
- Fatos conferidos em 02/11:
  - Z-API: `GET …/device` → `{phone, name, …}`; `GET …/disconnect` → `{value:true}`; as duas com o Client-Token.
  - Evolution: `GET {base}/instance/fetchInstances?instanceName=X` → lista com `name`, `ownerJid` ("5511…@s.whatsapp.net") e `profileName`. Com a chave da instância, só funciona se a Evolution guarda as instâncias no banco; senão volta 401, e o número fica desconhecido. Na v1: `[{instance:{instanceName, owner}}]`.
  - Evolution: `DELETE {base}/instance/logout/{nome}` → `{status:"SUCCESS"}`; já fechada, volta 400 "is not connected", que conta como sucesso.

**Contratos:**
- `servidor/numero-whatsapp.ts` (novo, puro, usado no servidor e na tela):
  - `normalizarNumero(texto): string | null` — só dígitos, com o país. Antes de tudo, saem os caracteres invisíveis de um número copiado (as marcas de direção que o WhatsApp no Android põe e o BOM), e os traços Unicode (hífen que não quebra, travessão, sinal de menos) contam como hífen. Com "+": 8 a 15 dígitos. Sem "+": tira os zeros da frente; 10 ou 11 dígitos ganham o 55; 12 ou 13 começando com 55 ficam; o resto é null. No Brasil, o DDD tem 2 dígitos de 1 a 9, e o número tem 8 dígitos (começando de 2 a 9) ou 9 começando com 9.
  - `mesmoNumero(a, b): boolean` — iguais, ou os dois do Brasil com o mesmo DDD e os mesmos 8 últimos dígitos.
  - `formatarNumero(digitos): string` — "+55 11 98765-4321" e "+55 11 8765-4321"; fora do Brasil, "+" e os dígitos.
  - `numeroDoJid(jid): string | null` — "5511987654321@s.whatsapp.net" e "…:12@s.whatsapp.net" viram os dígitos; `@lid`, grupo e o resto viram null.
- `servidor/conexao.ts`: o ok de `ResultadoConexao` ganha `numero?: string` (dígitos). Conectada, a Z-API pede o `/device` e a Evolution o `fetchInstances`, no mesmo prazo. A falha não derruba: fica o rótulo de hoje, sem `numero`. Com o número, `rotulo = formatarNumero(numero)`. Exporta `requisicaoNumeroZapi`, `requisicaoNumeroEvolution`, `lerNumeroZapi(r)` e `lerNumeroEvolution(r, nome)`. Na Evolution, o dono só vale com o item "open": a v2 marca "open" na memória antes de gravar o `ownerJid` e o `connectionStatus` (juntos) no banco que o `fetchInstances` lê, e nesse meio-tempo o item traz o dono antigo. Sem o "open", o app espera `ESPERA_DONO_EVOLUTION_MS` (1 s) e lê de novo, uma vez, no mesmo prazo; se continuar sem, o número fica desconhecido.
- `servidor/qr-conexao.ts`: `requisicaoDesconectarZapi`, `requisicaoDesconectarEvolution`, `mapearDesconectar` e `desconectarCelularLogica({gateway, campos}, opcoes?)`, que devolve `ResultadoDesconectarCelular = {ok:true} | {ok:false; erro: ErroConexao; campo?; mensagem}`, com a mensagem blindada.
- `mensageria/qr.server.ts` e `qr.functions.ts`: `desconectarCelularConexaoLogica(ctx, {gateway, campos})`, só admin (`SemAcesso`), e a função de servidor `desconectarCelular` (POST), com `lerEntradaDesconectarCelular`.
- `mensageria/configuracao.server.ts`, no `salvarConexaoLogica` da Z-API e da Evolution:
  - antes de falar com o gateway, `numero` vazio ou inválido → `{ok:false, erro:"numero_invalido", campo:"numero", mensagem:"Digite o número do WhatsApp com DDD, por exemplo 11 98765-4321. De outro país, comece com + e o código."}`;
  - conectada com outro número → `{ok:false, erro:"numero_diferente", numero_conectado, numero_informado, mensagem:"Este celular é do X, não do Y que você informou."}` (números formatados), sem gravar nada;
  - grava `nome = formatarNumero(informado)` e `parametros = {...montada.parametros, numero: validacao.numero ?? informado}`.
- `mensageria/configuracao/numero.server.ts` (novo): `conferirNumeroDaConexao(c, validacao, opcoes)`, com a regra do conserto. O `conferirConexaoLogica` chama em poucas linhas. `ResultadoConferirConexao` ganha `{ok:false, erro:"numero_diferente", numero_conectado, numero_salvo, desconectado: boolean, status:"desconectada", mensagem}`.
- `plataforma/configuracao/textos.ts`: `numero_diferente` → "Um celular de outro número leu o QR code. Leia o QR code com o celular do número desta conexão." É neutra porque o mesmo `ultimo_erro` fica gravado quando o desconectar falha. A frase "a Nina desconectou ele" ou "não conseguiu desconectar ele" só vem na `mensagem` do servidor.
- Dados:
  - `dados/onboarding.ts` e `Onboarding.tsx` ganham `desconectarCelular(e)`;
  - em `dados/configuracao.ts`, `FalhaConfiguracao` ganha `numeroConectado?`, `numeroInformado?`, `numeroSalvo?` e `desconectado?` (o `recusaDe` copia), e `AcoesConfiguracao` ganha `desconectarCelular(gateway, campos)` (no exemplo, ok).
- `onboarding/lista/dados.ts`: `CampoGateway.tel?: boolean` (type, inputMode e autocomplete "tel", em `EtapaConexao` e no `Fluxo`). O 1º campo da Z-API e da Evolution: `{id:"numero", label:"Número do WhatsApp", ph:"11 98765-4321", ajuda:"O do celular que vai ler o QR code, com DDD. De outro país, comece com + e o código.", tel:true}`.
- `onboarding/conexao/qr/PassoQr.tsx` e `DiscoQr.tsx` (novo):
  - props novas: `numero?` (formatado; o passo 1 vira "Abra o WhatsApp no celular do {numero}."), `diferente?: {conectado, informado, aoUsar, aoDesconectar, desconectando, erro}` (palco; ignora o `estado`) e `aviso?` (cartão: linha de atenção acima do QR);
  - o título do `diferente` é "Outro número leu o QR code" (a frase logo abaixo já começa com "Este celular é do …");
  - os números formatados nunca quebram no meio da linha: `semQuebrarNumeros(texto)` põe cada um num trecho com `white-space: nowrap`, sem mudar o texto, no passo 1, na frase do `diferente`, no "Usar o …", no `aviso` e na linha de erro;
  - na falha do "Desconectar e ler de novo", o foco volta ao botão (`{idTitulo}-desconectar`); no onboarding, a rejeição confere a sessão (`sessaoTerminou`) e, sem ela, vai ao erro com "Entrar de novo";
  - no palco, o `DiscoQr` fica exatamente sobre o disco (centro 6,5rem acima do topo do texto; 9,5rem → 15rem; raio 50% → 1,25rem), aparece sem piscar e sem a animação de entrada do texto, e vem depois do título na ordem do DOM;
  - formas: círculo com o logo, com o fundo de cada gateway (passkey, erro, diferente, conectado), e quadro (carregando com o logo no meio, qr com a barra na base, expirado com "Gerar outro QR code" por cima);
  - os 3 passos ficam num bloco centralizado, com o texto alinhado à esquerda;
  - `TEMPO_VOLTA_DISCO_MS = 450` (0 com movimento reduzido): depois do `conectado`, quem usa o passo espera esse tempo antes de salvar;
  - em `Lista.module.css`, `.val[data-vis='qr'] .disco` troca o `scale(0.75)` por `visibility: hidden`.

**Tasks:**

| # | Etapa | Arquivos | Aceite (o agente roda) |
|---|---|---|---|
| F1 | fundação | `servidor/numero-whatsapp.ts`, `servidor/conexao.ts`, `servidor/qr-conexao.ts`, `mensageria/qr.server.ts`, `mensageria/qr.functions.ts`, `mensageria/configuracao.server.ts`, `mensageria/configuracao/numero.server.ts`, a chamada em `configuracao/acoes.server.ts`, `plataforma/configuracao/textos.ts`, `dados/onboarding.ts`, `Onboarding.tsx`, `dados/configuracao.ts`, `onboarding/lista/dados.ts` e o `tel` em `EtapaConexao.tsx` e `Fluxo.tsx`; testes `q6-numero.test.ts` e `q7-numero-servidor.test.ts` | os casos da regra de normalizar, mesmo, formatar e jid; `/device` e `fetchInstances` (v2, v1, 401, lista vazia) dão número e rótulo, e a falha mantém o rótulo antigo; salvar: inválido sem chamar o gateway, diferente sem gravar, igual com o 9 a mais grava; conferir: diferente chama o logout e grava `numero_diferente`, sem número salvo regrava; desconectar: as 2 requisições, 400 "not connected" = ok, só admin; o campo vem primeiro nas 2 e o `recusaDe` leva os campos novos; tsc e os testes atuais passam |
| F2 | fundação | `PassoQr.tsx`, `PassoQr.module.css`, `DiscoQr.tsx` e `Lista.module.css` (só a regra do disco); teste `q8-disco-qr.test.tsx` | as formas por estado; o número no passo 1; o `diferente` com os 2 botões e o `desconectando`; o `aviso` no cartão; o cartão sem `DiscoQr`; tsc e os testes atuais passam |
| C1 | construção | `EtapaConexao.tsx`, as alturas de `.lista.sob[data-fase='qr']` em `Lista.module.css`, `q3` | `numero_diferente` leva ao passo com os 2 botões; "Usar" salva com o número conectado; "Desconectar" chama `desconectarCelular` e volta ao QR; o salvar espera `TEMPO_VOLTA_DISCO_MS` |
| C2 | construção | `Fluxo.tsx`, `TelaConfiguracao.tsx`, `q4` | a troca funciona como o onboarding; no conserto, `numero_diferente` reabre o QR com o aviso; o "Testar" mostra a frase; o "Colar os dados de novo" traz o número salvo |

**Execução:** F1 e F2 em paralelo, cada uma numa worktree em `f443d8d`, com 1 revisor cada (F2 segue os contratos acima). Depois, a integração numa worktree (tsc, testes, build), e então C1 e C2 em paralelo. Na revisão final, 1 revisor de servidor e 1 de tela, depois 1 corretor e a checagem. Os prints (1440 e 390 px) ficam com a sessão principal, com o kit. A sessão da voz (`local_b1608ed0`) tem mudanças sem commit em `Fluxo.tsx`, `TelaConfiguracao.tsx`, `dados/*.ts`, `Onboarding.tsx`, `textos.ts`, `Lista.module.css` e `acoes.server.ts`. As mudanças daqui só acrescentam, e quem commitar depois aplica a sua por cima da outra, sem sobrescrever. Commit e push só com ordem do Davi.
