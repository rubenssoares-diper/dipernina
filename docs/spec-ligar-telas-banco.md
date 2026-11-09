# Spec: ligar as telas da Nina ao banco

Etapa 2 do fluxo de feature (02/11/2026). As perguntas e a análise estão em `docs/plano-ligar-telas-banco.md` (blocos 1 a 4, todos com "ok"). Os agentes leem esta spec e a seção "Mudanças no banco" do plano.

## 1. Decisões

**Do Davi** (os números são os das perguntas do plano):
1. Só entra quem foi convidado. A conta sem membro, ou desativada, vê "Sua conta não tem acesso. Peça um convite ao admin", com Sair. O convite tem "Copiar link".
2. O onboarding é só do admin e vale para a empresa. O atendente vai direto para `/app`. A Nina só atende depois do onboarding concluído.
3. A Nina nunca tira o lead de Ganho nem de Perdido. Numa etapa aberta escolhida por uma pessoa, ela só move depois que alguém devolver a conversa. Ela pode mandar para Perdido. No contato, só preenche campo vazio.
4. Entram em "Precisam de você": o lead que escreve numa conversa sem responsável e sem espera; e as conversas de quem foi desativado (todas, inclusive em Ganho e Perdido).
5. Na v1, ficam escondidos o Reagir, o Vídeo no anexo e o "Manter aqui". A Citação é de verdade nos 4 gateways.
6. A conversa vira lida quando a pessoa abre ou mexe (a regra do Chat), nas 3 telas, e é aí que o lead vê o azul.
7. A mensagem da tela sai na hora: depois de gravar, a tela pede uma passada de envio.
8. "Tentar de novo" só em mensagem da equipe, e nunca quando ela pode ter chegado. Os avisos de passagem ficam, gravados daqui em diante.
9. Dashboard:
   - passados para a equipe = passagens do período, separando decisão e falha;
   - um problema junta as falhas seguidas do mesmo motivo;
   - enviadas = só o que saiu;
   - o custo do onboarding entra no total, numa linha própria.
10. Configuração:
    - Escuta "Ativa, usando a chave do cérebro";
    - "Conferir" e "Testar" fazem a conferência grátis;
    - a Saúde avisa quando o worker passa 3 min sem rodar;
    - o verde do Ritmo depende da Saúde.
11. Contexto:
    - os anexos ficam escondidos;
    - as mudanças de dois admins se juntam por campo, e no mesmo campo o segundo recebe "contexto_mudou";
    - as versões são numeradas 1, 2, 3, sem buracos;
    - o limite é de 2.000 letras por campo.
12. Contatos:
    - páginas de 50;
    - a auditoria guarda o nome do apagado;
    - o custo dele fica no total;
    - o diálogo avisa que ele volta como lead novo;
    - os fatos e o próximo passo são só para ler.
13. Kanban:
    - o "visto" é guardado por pessoa;
    - a Nina dá um motivo curto ao mover;
    - Ganho e Perdido mostram os últimos 30 dias, com o total;
    - a busca no servidor olha também as mensagens e traz 50 resultados.
14. Onboarding:
    - sai o conector do Lovable;
    - na Meta, o endereço e o token aparecem no quadro de sucesso;
    - feito na prévia, ele avisa para salvar a conexão de novo depois de publicar;
    - quem sai no meio recomeça do que já foi gravado.
15. Equipe e tour:
    - o tour aparece uma vez por pessoa;
    - o convite vence, e o Reenviar manda um link novo;
    - a mensagem pendente de quem foi desativado vai para o lead.

**Premissas:**
- Leituras pelo cliente do navegador, sob RLS; o servidor entra só onde precisa de segredo ou da chave de serviço.
- As regras calculadas (ativa agora, esfriando, aguardando) ficam em `exemplo/regras.ts`, aplicadas às linhas do banco. O banco só conta, filtra e pagina.
- A caixa de escrever bloqueia quando a conexão ativa não está `conectada` (regra de hoje, `regras.ts`).
- O motivo do movimento da Nina vai na entrada da ferramenta `mover_etapa`, que já fica em `rodadas.ferramentas`. O Kanban lê pelo `contato_etapa_historico.rodada_id`, sem mudar a assinatura de `nina_mover_etapa`.
- O cadastro fecha pelo app: o gatilho da 1ª conta já não cria membro para as outras, e o membro convidado nasce no `aceitarConvite`. O "Disable sign-up" fica desligado, porque iria no remix.
- O limite de 2.000 letras é conferido em `contexto_salvar` e na tela, sem CHECK na tabela, para não quebrar linhas antigas.
- O `ProvedorExemplo` continua só para os testes.
- O commit das telas segue a regra de 30/10 (pela orquestradora das telas). O banco e a mensageria são commitados por esta sessão, sempre com ordem literal do Davi.

**Fora desta entrega:**
- reação e vídeo (2ª rodada);
- anexos do Contexto;
- bloquear o número de um contato apagado;
- editar os fatos da Nina;
- histórico de webhooks;
- último acesso da pessoa.

## 2. Contratos

### 2.1 Camada de dados (front): `src/features/plataforma/dados/`

```ts
// tipos.ts
type Erro = ErroExemplo | "sem_acesso" | "etapa_arquivada" | "contexto_mudou" | "nao_reenviavel" | "limite_tamanho" | "falha";
type Resultado<T = undefined> =
  | { ok: true; id?: string; assumiu?: boolean; valor?: T }
  | { ok: false; erro: Erro; detalhe?: string };
type Leitura<T> = { dados: T | undefined; carregando: boolean; erro: Erro | null; tentarDeNovo: () => void };

// erros.ts: traduzirErro(e: unknown): { erro: Erro; detalhe?: string }
//   P0001 → o código da mensagem (lista em 2.3); 42501 → sem_acesso; 23505 → email_em_uso;
//   23514 → nome_vazio ou limite_tamanho (pela constraint); 22P02 → nao_encontrado;
//   UPDATE com 0 linhas → nao_encontrado; rede ou desconhecido → falha (detalhe = texto cru).

// chaves.ts: CHAVES (chaves do React Query) e INVALIDA: Record<keyof AcoesDados, ChaveRaiz[]>,
//   a tabela "ação → o que ela atualiza" (toda ação invalida pela tabela que mudou, não pela tela).

// fonte.ts
interface AcoesDados {            // AcoesExemplo sem reagir, simularNina, recomecar e alternarSimulacao
  enviarMensagem(conversaId: string, m: NovaMensagem & { arquivo?: Blob }): Promise<Resultado>;
  assumir(conversaId: string): Promise<Resultado>;
  devolverParaNina(conversaId: string): Promise<Resultado>;
  marcarLida(conversaId: string): Promise<Resultado>;      // também pede o "lido" no WhatsApp (decisão 6)
  tentarDeNovo(mensagemId: string): Promise<Resultado>;
  moverEtapa(contatoId: string, etapaId: string): Promise<Resultado>;
  editarContato(contatoId: string, campos: CamposContato): Promise<Resultado>;
  editarEtapa(etapaId: string, campos: CamposEtapa): Promise<Resultado>;
  reordenarEtapas(ids: string[]): Promise<Resultado>;
  apagarContato(contatoId: string): Promise<Resultado>;
  marcarVisto(onde: "kanban" | "tour"): Promise<Resultado>;
}
interface FonteDados {
  useEu(): { membro: Membro & { vistos: Record<string, string> }; ehAdmin: boolean }; // garantido dentro de /app
  useMembros(): Leitura<Membro[]>;             // inclui inativos
  useEtapas(): Leitura<Etapa[]>;               // inclui arquivadas
  useConexaoAtiva(): Leitura<Conexao | null>;  // colunas listadas, nunca select('*')
  useConfiguracao(): Leitura<Configuracao & { worker_visto_em: string | null }>;
  useContextoAtual(): Leitura<VersaoContextoBanco | null>;
  useAguardando(): Leitura<Conversa[]>;        // sem paginação; a mesma regra de estaAguardando
  useChaves(): Leitura<ChaveIA[]>;             // atendente: []
  acoes: AcoesDados;
}
// ProvedorDados.tsx: <ProvedorDados fonte="banco"> ou <ProvedorDados exemplo={EstadoBase}>; useDados(): FonteDados.
//   O modo exemplo embrulha o reducer atual, com ações assíncronas (os testes usam este modo).
// tempoReal.tsx: <AssinanteTempoReal/>, um canal só, montado na casca. Mapa tabela → CHAVES;
//   reconectou ou a janela voltou ao foco → invalida o que está aberto; DELETE remove pelo id.
// estados.tsx: <Carregando forma="lista|cartao|texto"/>, <Vazio/>, <ErroLeitura tentarDeNovo/> (Esqueleto e EstadoVazio do Subido).
// abrirPorId.ts: useAbrirPorId(valor, buscar(id)): confere uuid, espera carregar, busca fora da página, depois limpa.
// midia.ts: useUrlMidia(caminhos: string[]): createSignedUrls em lote (validade 1 h, cache 50 min);
//   trata midia_status pendente, falhou e expirada.
// envio.ts: cada mensagem nasce com o id gerado no navegador; o bucket é garantido 1 vez por sessão;
//   upload em {conversa_id}/{id}; insert com status 'na_fila' explícito e sem conexao_id;
//   uma por vez, esperando; depois do último insert, pedirEnvio() sem esperar a resposta.
```

As leituras de cada área (`dados/<area>.ts`) são escritas na construção, sempre com `CHAVES`, `traduzirErro` e `Leitura<T>`.

### 2.2 Acesso e casca

- `carregarEu()`: `select id, nome, email, papel, ativo, user_id, criado_em, vistos from membros where user_id = auth.uid()`, pelo `ensureQueryData` do router. Uma linha ativa → Eu; senão, null.
- **Rotas:**
  - `/`: sem sessão → `/entrar`. Sem Eu → `/sem-acesso`. Admin sem onboarding concluído → `/onboarding`. Senão → `/app`.
  - `/onboarding`: só o admin, e só enquanto não concluído.
  - `/app`: exige Eu, senão `/sem-acesso`.
  - `/sem-acesso` (nova): o texto da decisão 1 e Sair.
  - `/convite` (nova, dentro de `_conta`): chega pelo link, pede nome e senha (`auth.updateUser`) e chama `aceitarConvite`.
- Eu é relido quando a janela volta ao foco e quando uma ação devolve `sem_acesso`.
- **Casca:**
  - `ProvedorPapel` recebe o papel do Eu (acaba o admin fixo);
  - o nome do topo vem de `membros.nome`;
  - a empresa e o tom vêm de `useContextoAtual`;
  - o contador do Chat vem de `useAguardando`;
  - o rodapé do WhatsApp vem de `useConexaoAtiva`;
  - o tour aparece uma vez, por `vistos.tour`;
  - o Sair limpa o cache do React Query.

### 2.3 Banco: o pacote (SQL no scratchpad `banco2/sql/`, aplicado pelo agente do Lovable)

Regras de todo SQL:
- `security definer set search_path = ''`, com nomes qualificados;
- toda função nova tem `revoke execute ... from public, anon`. As de tela recebem `grant` para `authenticated` e `service_role` e conferem `eh_membro()` ou `eh_admin()`, com erro `sem_acesso`. As do servidor recebem `grant` só para `service_role`;
- funções recriadas com `CREATE OR REPLACE` e a mesma assinatura da migration de origem;
- fuso `America/Sao_Paulo`;
- nada de `vault` nem de `storage.buckets`.

**Envio 1, enums (`10-enums.sql`):**
- `auditoria_acao` ganha `membro_reativado`, `convite_reenviado`, `convite_cancelado`, `membro_entrou` e `ritmo_alterado`;
- tipo novo `conversa_evento_tipo`: `passou`, `assumiu`, `devolveu`, `celular`, `voltou_para_fila`.

**Envio 2, tabelas, colunas e policies (`20-tabelas.sql`):**
- **`conversa_eventos`:**
  - colunas: id uuid; conversa_id (fk, cascade); tipo; membro_id (fk set null); de text (`nina|espera|outro|celular`); de_membro_id (fk set null); motivo `motivo_humano`; por_envio bool, default false; criado_em;
  - índice (conversa_id, criado_em);
  - membro lê; ninguém grava pela tela.
- **`conexao_eventos`:**
  - colunas: id; conexao_id (cascade); status_de, status_para; ativa_de, ativa_para; ultimo_erro; ator_membro_id (o membro do `auth.uid()`, nulo quando é o servidor); criado_em;
  - preenchida por gatilho AFTER UPDATE OF status, ativa em `conexoes`;
  - membro lê.
- **`convites`:**
  - colunas: id; email (unique, minúsculo); papel; convidado_por (fk membros); user_id uuid unique; enviado_em; criado_em;
  - admin lê; só o servidor grava.
- **`mensagens`:** `responde_a_id` uuid (fk mensagens, set null) e `midia_duracao_s` int (≥ 0), as duas com grant de insert para `authenticated`.
- **`conversas`:** `ultima_mensagem_id` (fk mensagens, set null) e `ultima_da_nina_em` timestamptz.
- **`contatos`:** `resumo_nina_em` timestamptz e `anotacoes_nina` jsonb, no formato `{fatos:[{rotulo,valor,mensagem_id?}], proximo_passo:{titulo,texto}|null}`.
- **`rodadas`:** `foi_para_equipe` bool not null, default false.
- **`ia_chamadas`:** `conversa_id` (fk conversas, set null), para a transcrição.
- **`configuracao`:**
  - `worker_visto_em` timestamptz;
  - check do ritmo: espera de 2 a 30 s, teto de 20 a 120 s, e teto ≥ espera + 5;
  - policy `configuracao_membro_le` (select para membro).
- **`membros`:** `vistos` jsonb not null, default `'{}'`, no formato `{"kanban": iso, "tour": iso}`.
- **`contexto_versoes`:**
  - `numero` int unique, preenchido nas linhas antigas pela ordem de id;
  - `restaurada_de` bigint (fk contexto_versoes).

**Envio 3, funções e gatilhos:**

Recriadas, em `30-conversa.sql`:
- **`tg_mensagens_apos_inserir()`**:
  - mantém `ultima_mensagem_id`;
  - grava o evento `assumiu`, com `por_envio` e o `de`, quando `humano_tela` tira a conversa da Nina, da espera, de outra pessoa ou do celular;
  - grava o evento `celular` em `humano_celular`;
  - a entrada do lead em conversa `humano`, sem responsável e sem espera, faz `aguardando_humano_desde = now()` (decisão 4).
- **`assumir_conversa(uuid)`**: grava o evento `assumiu`.
- **`devolver_para_nina(uuid)`**: grava o evento `devolveu`.
- **`nina_passar_para_humano(uuid)`**: grava o evento `passou` (`nina_passou`) e faz `foi_para_equipe = true`.
- **`falhar_rodada(uuid, motivo_humano, boolean)`**: no ramo que vai para humano, faz `foi_para_equipe = true` e grava o evento `passou` com o motivo.
- **`nina_mover_etapa(uuid, uuid)`**: recusa `etapa_travada` quando a etapa atual é ganho ou perdido, ou quando o último movimento do contato foi de membro e `devolvida_em` não é posterior a ele (decisão 3).
- **`nina_atualizar_contato(uuid, jsonb)`**:
  - nome, email e empresa só entram quando estão vazios (os preenchidos são ignorados, sem erro);
  - `resumo_nina` sempre, junto com `resumo_nina_em`;
  - as chaves `fatos` e `proximo_passo` vão para `anotacoes_nina`.
- **`pegar_rodadas(int)`**: devolve vazio enquanto `onboarding_concluido_em` for nulo.
- **`registrar_entrada(...)` e `registrar_saida_celular(...)`**: `p_msg.responde_a_id_externo` vira `responde_a_id`, pela mesma conexão; quando não acha, fica nulo.

Novas, também em `30-conversa.sql`:
- **gatilho `tg_mensagens_apos_atualizar`** (AFTER UPDATE OF status, apagada_em):
  - refaz `ultima_mensagem_id` e a prévia quando a última vira `cancelada` ou é apagada;
  - grava `ultima_da_nina_em` quando uma mensagem da Nina vira `enviada`.
- **`reenviar_mensagem(p_msg uuid) → void`** (membro):
  - só aceita saída `humano_tela` com status `falhou`;
  - o erro do envio que indica que o gateway pode ter aceitado dá `nao_reenviavel` (os códigos estão em `ciclo.server.ts` e em `pegar_envios`);
  - recusa também com `sem_conexao_ativa` e `janela_fechada`;
  - a mensagem volta para `na_fila`, com erro nulo, tentativas 0, `enviar_apos = now()` e a conexão ativa.

Novas, em `31-leituras.sql` (membro, salvo indicação):
- **`texto_busca(text) → text`** (immutable): minúsculo e sem acento, por `translate`.
- **`contatos_lista(p_busca text, p_recorte text, p_etapas uuid[], p_entrada_de date, p_entrada_ate date, p_ordem text, p_direcao text, p_limite int, p_deslocamento int) → jsonb {total, linhas}`**:
  - recortes: `todos`, `precisam`, `novos_hoje`, `com_nina`, `comigo`;
  - "Entrou em" pela data de São Paulo da `primeira_mensagem_em`;
  - o contato sem mensagem do lead entra só em `todos`.
- **`contatos_contadores() → jsonb {todos, precisam, novos_hoje, com_nina, comigo}`**.
- **`buscar_quadro(p_q text) → setof uuid`**: até 50 `contato_id`; olha nome, empresa, nome do WhatsApp e o texto e a transcrição das mensagens.
- **`custo_das_conversas(p_conversas uuid[]) → table(conversa_id, custo_usd)`** (admin; até 200 ids): soma pela `coalesce(ia_chamadas.conversa_id, rodadas.conversa_id)`.
- **`marcar_visto(p_onde text) → timestamptz`**: aceita `kanban` ou `tour`.
- **`reordenar_etapas(p_ids uuid[]) → void`** (admin):
  - um grupo só: as abertas, ou Ganho e Perdido;
  - erros `nao_encontrado` e `sem_permissao` (grupos misturados).

Novas, em `32-dashboard.sql`. Os formatos são os tipos de `dashboard/dados/tipos.ts` (`ResumoPeriodo`, `Funil`, `CustoPeriodo`, `ProblemaPeriodo[]`, `Agora`), sem os campos que o front calcula. As definições são as da decisão 9 e dos textos "como contamos" da tela.
- `dashboard_periodo(p_de timestamptz, p_ate timestamptz, p_estado_em timestamptz) → jsonb`;
- `dashboard_funil(p_de, p_ate, p_estado_em) → jsonb`;
- `dashboard_custo(p_de, p_ate) → jsonb` (admin);
- `dashboard_problemas(p_de, p_ate) → jsonb`;
- `dashboard_agora() → jsonb`.

Novas, em `33-equipe-contexto.sql`. Todas são só do admin, salvo `contexto_restaurar`, que também é.
- **`desativar_membro(p_membro uuid) → uuid[]`**:
  - devolve as conversas que voltaram para a fila;
  - erros `proprio_membro`, `ultimo_admin` e `nao_encontrado`;
  - as conversas com essa pessoa ficam sem responsável, com `aguardando_humano_desde = now()` e o evento `voltou_para_fila` (`de_membro_id`);
  - grava a auditoria `membro_desativado`.
- **`trocar_papel_membro(p_membro uuid, p_papel papel_membro) → void`**: erros `proprio_membro` e `ultimo_admin`; grava a auditoria `membro_papel_trocado`.
- **`reativar_membro(p_membro uuid) → void`**: grava a auditoria `membro_reativado`.
- **`contexto_salvar(p_base bigint, p_mudancas jsonb, p_origem contexto_origem default 'edicao') → jsonb {id, numero}`**:
  - usa trava (`pg_advisory_xact_lock`);
  - devolve `contexto_mudou` quando um campo mudado também mudou entre `p_base` e a versão atual;
  - devolve `limite_tamanho` acima de 2.000 letras por campo ou por resposta livre;
  - `p_base` nulo só quando não há versão.
- **`contexto_restaurar(p_versao bigint) → jsonb {id, numero}`**: grava com origem `restauracao` e `restaurada_de`.
- **`concluir_onboarding() → timestamptz`**: pode ser chamada de novo sem efeito (usa `coalesce`).

**Envio 4, tempo real (`40-tempo-real.sql`):** a publicação ganha `etapas`, `contato_etapa_historico`, `rodadas`, `membros` e `conversa_eventos`, no mesmo bloco idempotente da 0000. `conexoes` e `ia_chaves` ficam de fora; a tela relê no foco e a cada 60 s.

**Códigos P0001 novos:** `etapa_travada` (só a Nina recebe), `nao_reenviavel`, `proprio_membro`, `contexto_mudou` e `limite_tamanho`. Continuam os de hoje: `sem_acesso`, `etapa_arquivada`, `etapa_com_leads`, `sem_etapa_de_entrada`, `sem_conexao_ativa`, `janela_fechada`, `ultimo_admin`, `conversa_nao_encontrada` e `nao_encontrado`.

### 2.4 Funções de servidor

Todas usam `createServerFn` com `requireSupabaseAuth`. O `supabaseAdmin` é importado só dentro do handler. O papel é conferido por `eh_membro()` ou `eh_admin()` com o cliente do usuário. O retorno é `{ ok: true, ... } | { ok: false, erro }`.

- **`plataforma/dados/servidor.functions.ts` (e `.server.ts`):**
  - `garantirBucketMidias()` (membro);
  - `pedirEnvio()` (membro): roda `rodarCiclo({ somenteEnvios: true, orcamentoMs: 12_000 })`;
  - `marcarLidaNoWhatsApp({ conversaId })` (membro);
  - `apagarContato({ contatoId })` (admin): apaga primeiro os arquivos `midias/{conversa_id}/*`, depois o contato (a cascata leva o resto), e grava a auditoria `contato_apagado` com `{nome}`.
- **`plataforma/equipe/equipe.functions.ts` (e `.server.ts`):**
  - `convidarMembro({ email, papel })` (admin):
    - grava o convite e chama `inviteUserByEmail`, com `redirectTo` = origem + `/convite`;
    - devolve `{conviteId}`, e o aviso `email_nao_enviado` quando o e-mail falha;
    - erros `email_invalido`, `email_em_uso` (membro ou convite) e `proprio_membro`;
    - o e-mail que já tem conta (criada sem convite; decisão de 02/11): o convite fica sem conta presa, e vai o link de acesso dessa conta (`signInWithOtp`, sem criar conta). "Copiar link" e "Reenviar" fazem o mesmo, e cancelar nunca apaga essa conta.
  - `linkDoConvite({ conviteId })` (admin): `generateLink` do tipo `magiclink`, com o mesmo `redirectTo`; devolve `{ link }`.
  - `reenviarConvite({ conviteId })` (admin);
  - `cancelarConvite({ conviteId })` (admin): apaga o convite e o usuário do Auth que ainda não entrou;
  - `aceitarConvite({ nome })` (sessão do convidado): cria a linha em `membros` com o papel do convite, apaga o convite e grava a auditoria `membro_entrou`.
    - acha o convite pela conta da sessão (a que o convite criou) ou, sem ele, pelo e-mail da sessão num convite sem conta presa (a conta já existia);
    - só aceita a sessão que entrou por um link ou código do e-mail (o `amr` do token tem `otp`, ou o tipo do link no fluxo PKCE). A sessão só de senha recebe `link_necessario`, porque quem criou a conta com o e-mail de outra pessoa sabe a senha;
    - a página `/convite` grava a senha nova e só então chama o aceitar. Na conta que já existia, o aceitar encerra as outras sessões dela (`admin.signOut` com o token do próprio pedido e `"others"`) antes de criar o membro, e não aceita se não conseguir (`sessoes_nao_encerradas`);
    - a sessão que entrou só com a senha nem vê o formulário: a página lê o `amr` do token (`entrada.ts`, a mesma regra do servidor) e pede para abrir o link do e-mail.
- **`mensageria/configuracao.functions.ts` (M1, todas só do admin):**
  - `desconectarConexao()`;
  - `conferirConexao()`;
  - `consertarCampoConexao({ campo, valor })`, só na Meta;
  - `revalidarChaveIA({ finalidade })`;
  - `listarModelosDaChave({ finalidade })`;
  - `trocarModeloIA({ finalidade, modelo })`;
  - `removerChaveIA({ finalidade })`;
  - `salvarRitmo({ espera, teto })`, com a auditoria `ritmo_alterado`.

### 2.5 Mensageria (M1)

- `salvarConexao` passa a devolver `nome` e `gateway`.
- `salvarChaveIA` mantém o `workspace_id` quando o campo não vem.
- A rota do worker grava `configuracao.worker_visto_em` a cada chamada.
- `rodarCiclo` ganha a opção `somenteEnvios`.
- A ferramenta `mover_etapa` pede o `motivo` (frase curta). A `atualizar_contato` aceita `fatos` e `proximo_passo`. As instruções da SDR explicam as travas da decisão 3.
- `transcrever` recebe e grava o `conversa_id` em `ia_chamadas`.
- **Citação nos 4 gateways:**
  - no envio, `PedidoEnvio.respondeA` leva o `id_externo` da mensagem citada;
  - na entrada, os tradutores preenchem `responde_a_id_externo`.
- Os adaptadores ganham `marcarLida` separado do "digitando".
- `pegar_envios` lê `responde_a_id` para montar a citação.

### 2.6 Ajustes da fundação (02/11/2026, valem por cima da 2.3 a 2.5)

- **Eventos:**
  - o `assumiu` por envio só é gravado quando a mensagem da tela tira a conversa da Nina, da espera ou do celular. Mandar numa conversa de outra pessoa não troca o responsável nem grava evento (é a regra do reducer). O `de = outro` só aparece pelo botão Assumir;
  - o `celular` só é gravado quando tira a conversa da Nina ou da espera;
  - o `voltou_para_fila` grava `de = outro`, `de_membro_id` = a pessoa desativada, e `membro_id` nulo.
- **Recriadas a mais:** o `concluir_envio`, que apaga o evento `celular` da duplicata do eco.
- **Funções novas a mais:**
  - `mensagem_da_conversa(uuid, uuid)` e a policy restritiva `mensagens_citacao_mesma_conversa`: a tela só cita mensagem da mesma conversa;
  - o gatilho `contexto_numerar`, que dá o `numero` a toda versão nova.
- **A versão atual do Contexto** é a de maior id, a mesma que a Nina usa.
- **`reenviar_mensagem`:** `falha_no_gateway` (o gateway avisou que não entregou) pode sair de novo, e limpa `id_externo` e `id_gateway`.
- **Códigos de erro fora da lista:** `parametro_invalido` e `mudancas_invalidas` (errcode 22023) e `periodo_invalido` (P0001) são erro de programação. O `traduzirErro` manda os três para `falha`, com o detalhe.
- **`pedirEnvio`** usa `ORCAMENTO_SOMENTE_ENVIOS_MS` (18,5 s, de `nucleo/ciclo.server.ts`) no lugar de 12 s, para caber uma mídia.
- **"Lido" no WhatsApp:**
  - o `marcarLidaNoWhatsApp` trata `false` como normal: a Zernio não tem "lido" sem "digitando", e na Evolution o contato só com lid também não marca;
  - o `RefLida` leva só ids de entrada, em ordem de tempo.
- **Configuração:**
  - `removerChaveIA` só aceita a finalidade `transcricao`;
  - `consertarCampoConexao` aceita `token`, `appSecret` e `wabaId`;
  - `revalidarChaveIA` marca a chave como inválida só em `chave_invalida`;
  - `trocarModeloIA` audita com `chave_trocada` e o detalhe `{so_modelo: true}`.
- **Dashboard:** `CustoPeriodo.porTipo` ganha `onboarding`.
- **Envio com citação:** um erro definitivo de envio com citação tenta uma vez sem a citação.
- **Índices a mais:** `mensagens(momento)`, `rodadas(terminada_em)` (concluídas e falhas) e `conversa_eventos(tipo, criado_em)`.
- **Sem mensagem otimista na v1:** a lista mostra a mensagem da tela depois que o insert volta. Se uma área quiser mostrar antes, o casamento com o eco pelo id vira um ajudante comum em `dados/`.
- **Áudio gravado:** a caixa grava em `audio/mp4` (AAC) quando o navegador permite, antes do webm. A API oficial da Meta não aceita webm, e o Chrome não grava OGG.
- **Ordem do envio 3:** o `pegar_rodadas` novo só atende depois de `onboarding_concluido_em`. O envio 3 só vai junto com a C8 publicada, porque o fim do onboarding chama `concluir_onboarding`, ou depois de o admin concluir o onboarding pela tela nova.
- **Erros iguais nos dois modos:** o modo exemplo devolve `sem_acesso` onde o banco devolve `sem_acesso`. Quando o atendente edita uma etapa, a RLS não altera nenhuma linha e o resultado é `nao_encontrado`; a tela trata os dois códigos com o mesmo texto de "sem permissão".
- **A camada de dados mudou na F1** (vale o código, não a 2.1):
  - o Layout se dividiu em `LayoutBanco` (a rota) e `LayoutExemplo` (os testes);
  - as funções de servidor entram pela prop `servidor` do `ProvedorDados`;
  - `marcarVisto` devolve `Resultado<string>`.

## 3. Tasks

| # | Etapa | O quê | Arquivos | Aceite (o agente roda e dá sim ou não) |
|---|---|---|---|---|
| F3a | fundação | SQL dos envios 1, 2 e 4, mais o harness aplicando antes `drizzle/migrations/0000..0003` | `banco2/sql/10-enums.sql`, `20-tabelas.sql`, `40-tempo-real.sql`, `banco2/teste/*` | `node banco2/teste/rodar.mjs` sem falha. Testes cobrem: o atendente não lê `convites`; o membro lê `configuracao`; o `authenticated` não grava em `conversa_eventos`; insert com `responde_a_id` funciona; o check do ritmo; `numero` sem buracos nas linhas antigas; publicação com as 5 tabelas |
| F3b | fundação | Funções de conversa (2.3, `30-conversa.sql`) | `banco2/sql/30-conversa.sql`, `teste/30-*.test.mjs` | Testes de cada regra: decisão 3 (Ganho, Perdido, movimento humano antes e depois de devolver); decisão 4 (lead depois do celular); eventos de assumir, devolver, passar, falhar e celular; prévia refeita depois do cancelamento; `pegar_rodadas` vazio sem onboarding; citação na entrada; `reenviar_mensagem` recusa `nao_reenviavel` e o atendente reenvia a mensagem da equipe |
| F3c | fundação | Funções de leitura (`31-leituras.sql`) | `banco2/sql/31-leituras.sql`, `teste/31-*` | "Novos hoje" na virada do dia (23:59 e 00:00, -03:00); 1.500 contatos paginados com `total` certo; busca sem acento; o atendente recebe `sem_acesso` no custo; o custo inclui a transcrição; `reordenar_etapas` recusa grupos misturados |
| F3d | fundação | Dashboard (`32-dashboard.sql`) | `banco2/sql/32-dashboard.sql`, `teste/32-*` | Cada definição da decisão 9, com dados montados; virada do dia; `p_estado_em` lê como estava; o atendente sem custo; formatos batem com `dashboard/dados/tipos.ts` |
| F3e | fundação | Equipe, Contexto e onboarding (`33-equipe-contexto.sql`) | `banco2/sql/33-*.sql`, `teste/33-*` | `proprio_membro`; `ultimo_admin`; desativar devolve todas as conversas, inclusive Ganho e Perdido, com evento; `contexto_mudou` no mesmo campo e mudanças juntas em campos diferentes; `limite_tamanho`; `numero` sem buraco depois de um erro; `concluir_onboarding` pode repetir; o atendente recebe `sem_acesso` |
| M1 | fundação | Mensageria (2.4, terceiro bloco, e 2.5) | `src/features/mensageria/**` | `bun run test` e `tsc` passam; teste novo para cada mudança de 2.5 e para cada função nova de servidor (com supabase falso) |
| F1 | fundação | Camada de dados (2.1) | `src/features/plataforma/dados/**` (novo) | tsc; suíte inteira; testes: `traduzirErro` cobre cada código de 2.3; `INVALIDA` tem todas as ações; o modo exemplo passa os mesmos casos do reducer; o assinante invalida ao reconectar; `useUrlMidia` busca em lote |
| F2 | fundação | Acesso e casca (2.2) | `src/routes/{index,app,onboarding,-sessao}.tsx`, `src/routes/sem-acesso.tsx`, `src/routes/_conta/convite.tsx`, `plataforma/{Layout,papel,conta,areas,atalhos,tour,PainelNina}.*` | Testes das 6 rotas da 2.2 (sem Eu, inativo, atendente no onboarding, admin sem onboarding, concluído); papel = Eu; nome do topo = `membros.nome`; tour uma vez |
| F4 | fundação | Funções de servidor da plataforma (2.4, primeiro bloco) | `plataforma/dados/servidor.*` | Testes com supabase falso: `apagarContato` apaga os arquivos antes da linha; sem admin → `sem_acesso`; `pedirEnvio` chama `somenteEnvios` |
| F5 | fundação | Peças de conversa comuns | `plataforma/comum/{CaixaEscrever,Bolha,EventoConversa}.*` | Anexo e gravação reais; citação; envio um por vez; Vídeo e Reagir escondidos; mídia por link assinado nos 3 estados; "Tentar de novo" só onde a decisão 8 deixa; avisos lidos de `conversa_eventos`; prints em 2 larguras |
| C1–C8 | construção | Chat, Kanban, Contatos, Dashboard, Configuração, Contexto, Equipe (com `/convite`) e onboarding | a pasta de cada área (`chat/`, `kanban/`, `contatos/`, `dashboard/`, `configuracao/`, `contexto/`, `equipe/`, `onboarding/` e `servidor/`) | A área lê só por `useDados()` e `dados/<area>.ts` (grep sem `useExemplo` na área); as decisões da área cumpridas, cada uma com teste; estados de carregando, vazio e erro; prints em 2 larguras; tsc e a suíte inteira |

## 4. Execução

- **Já (não dependem da Equipe):** F3a; depois F3b, F3c, F3d e F3e em paralelo, porque precisam das colunas da F3a. M1 roda em paralelo com tudo. Essas tasks só mexem em `banco2/` e em `src/features/mensageria/`.
- **Depois do commit da Equipe** (ela está na pasta, sem commit, e mexe em `exemplo/`): F1 e F2 em paralelo, em arquivos diferentes. Depois a F5 (precisa da F1) e a F4 (precisa da M1 e da F1).
- **Revisão da fundação:** 1 revisor por grupo (banco, mensageria e front), contra esta spec.
- **Pacote do banco** (sessão principal, com OK para cada envio): os 4 envios ao agente do Lovable, nesta ordem. Depois de cada um, conferir o arquivo novo em `drizzle/migrations/` e a estrutura por SELECT; no fim, puxar a `main` com o `types.ts`. **Precisa do conector do Lovable ligado de novo nesta sessão** (hoje está desconectado).
- **Construção:** C1 a C8 em paralelo, um agente por área, cada um na própria pasta. Os arquivos comuns são da F5 e da F2.
- **Revisão final:** banco (max), conversa (Chat, Kanban, Contatos e comum), admin (Configuração, Contexto, Equipe, onboarding e casca), Dashboard, e mensageria com servidor. Depois, 1 corretor e a checagem do que foi corrigido.
- **Entrega:** publicar (com OK) e testar com conta e número de teste, incluindo o teste ponta a ponta da mensageria. Commit e push só com ordem literal.

## 5. Resultado (02/11/2026)

**Banco:** as migrations 0004 a 0010 foram aplicadas pelo agente do Lovable (enums, tabelas, as 4 partes de funções e o tempo real). Cada arquivo em `drizzle/migrations/` é igual ao SQL testado (152 testes no PGlite, `banco2/` no scratchpad da sessão 8db5341a), e os grants foram conferidos por SELECT. Antes do envio do Dashboard, a autonomia passou a excluir também o evento `assumiu` (assumir pelo botão é passagem, pelo vocabulário da decisão 8).

**Código:** fundação (F1, F2, F4, F5, M1 e M2) e construção (C1 a C8, casca final), com revisão por área e correções. Depois do workflow, a sessão principal corrigiu:
- o atalho do `marcarLida`, que decidia por uma cópia velha do cache;
- o Sair, que não esquecia os rascunhos da caixa e os links das mídias;
- a Saúde do Dashboard com o onboarding aberto;
- o "Copiado" que aparecia antes de a cópia dar certo;
- o "Você desconectou" dito a qualquer admin.

Suíte inteira, tsc e build passam.

**Não testado:**
- o caminho real (banco, gateways, e-mail de convite);
- prints em 2 larguras, porque não dá para subir servidor nesta VM;
- o lint de formatação (prettier) dos arquivos novos.

**Limites conhecidos:**
- o quadro do Kanban relê inteiro a cada mensagem;
- o Chat faz 5 contagens por mudança;
- o `verVerifyToken` não relê o Eu num `sem_acesso`;
- a citação na Evolution com 5xx depende do teste com número real;
- os arquivos `chat/Passagem.*` ficaram sem uso.

**Decidido em 02/11:** a conta criada sem convite pode ser convidada depois. Ela recebe o link de acesso do login, cria uma senha nova ao entrar (a antiga deixa de valer) e sai dos outros aparelhos; o servidor só aceita a entrada pelo link do e-mail (seção 2.4). Limites:
- Um aparelho que já estava logado nessa conta perde a sessão no aceite e não renova mais. Mas o token de acesso que ele já tinha em mãos ainda lê e grava pelo banco até vencer (até 1 hora).
- A regra depende de o token do Lovable Cloud trazer o `amr`. O código do servidor de login e a biblioteca dizem que sim, mas só o teste pelo caminho real confirma. Sem o `amr`, nenhum convite é aceito: a tela pede para abrir o link do e-mail.

**Decisões do Davi pendentes:**
- a autonomia conta conversas que a Nina não atendeu;
- a linha "onboarding" do custo fica sempre em US$ 0,00;
- o "Tentar de novo" na Zernio depois de falha avisada pelo gateway (precisa de migration pequena);
- o "lido" na Zernio;
- se uma falha resolvida na tentativa seguinte conta como problema.
