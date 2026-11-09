# Spec: onboarding da Nina em código (onda 1)

Perguntas fechadas com o Davi em 28/10/2026. A referência de tela é a **versão final F** (`F-Final.dc.html`, no quadro https://claude.ai/artifact/KviKzPoXYt345SqU3raijY). A cópia local dela está em `$M/project/F-Final.dc.html`, com `$M = /tmp/claude-1000/-work-fresh-start/710933c5-8742-4363-8da2-93484f4fcd3e/scratchpad/mockups`. O banco está em `docs/spec-banco-nina.md` e ainda **não** foi aplicado. As regras do projeto ficam no `CLAUDE.md`.

## Decisões

**Do Davi**
1. **Onda 1** (esta): as telas do onboarding inteiras, fiéis ao F, mais o que funciona sem banco: criar conta, testar a credencial no gateway e testar a chave no provedor, no servidor do app e sem gravar nada. Gravar conexão, chave e Contexto fica para a **onda 2**, depois que o banco for aplicado.
2. **Conversa de onboarding:** roteiro fixo com os 8 campos do Contexto (`empresa_oferta`, `cliente_ideal`, `preco`, `diferenciais`, `objecoes`, `quando_passar_humano`, `tom_voz`, `horario`). No fim, o painel "O que eu já sei" fica editável e o usuário confirma. Na onda 1, as reações da Nina são frases fixas do roteiro; a IA de verdade (com a chave gravada) entra na onda 2.
3. **Menu e tour:** Chat, Contatos, Kanban, Dashboard, Equipe, Contexto e Configuração. Todas são telas vazias nesta onda.
4. **Botão do canto ("Fale com a Nina"):** igual ao F, mas as respostas são atalhos que levam às áreas. Não há conversa com IA.

**Premissas**
- **Visual Subido:** os tokens de `/work/projeto-subido/src/styles/subido.css` e os componentes de `/work/projeto-subido/src/components/subido/` são copiados para `src/` (o Davi autorizou; não mexer no projeto-subido). Fontes: Poppins e Geist Mono pelo Google Fonts, num `<link>` no `head` do `__root.tsx`.
- **Símbolo da Nina:** é o da E3, com os estados dormindo, carregando, check, acordada e fala. É um componente só.
- **Logos dos provedores:** vão em `public/logos/`, copiados de `$M/logos-baixados/`, seguindo as regras de `$M/regras/logos.md`.
- **Animações:** CSS e Web Animations API, copiando a coreografia do F. Nenhuma dependência nova.
- **Segurança das chaves:** a chave e a credencial só passam pela função do servidor. Nunca são gravadas, logadas nem devolvidas: a resposta traz só `ultimos4`.
- **Estado:** o estado do onboarding fica em `sessionStorage` na onda 1. Na onda 2 vai para o banco (`configuracao.onboarding_concluido_em`). A 1ª conta virar admin também é da onda 2, porque depende de um gatilho do banco.
- **Lista de modelos:** é curada, com preços de `docs/pesquisa-motores-ia.md`, sem buscar no provedor.
- **Webhook:** a URL do webhook (Meta e Zernio) aparece com a nota "fica ativa quando o processamento for ligado"; ainda não existe rota.
- **Conector do Lovable:** não tem API documentada para o app, então devolve `nao_suportado` e a tela mostra os passos para conectar no Lovable.

**Fora:** gravar qualquer coisa no banco, os convites da Equipe, a IA na conversa e no painel, os webhooks e o processamento, e o conteúdo das 7 áreas (elas são só telas vazias).

## Contratos

- **Rotas** (TanStack, em `src/routes/`):
  - `/entrar` e `/criar-conta`: o cartão no meio da tela, fora do fluxo;
  - `/onboarding`: uma rota só, com o orquestrador `src/features/onboarding/Onboarding.tsx` (as transições contínuas pedem o DOM compartilhado entre as etapas);
  - `/app`: layout com menu, tour e botão do canto, e as filhas `chat`, `contatos`, `kanban`, `dashboard`, `equipe`, `contexto` e `configuracao`;
  - `/`: redireciona para entrar, onboarding ou app, conforme a sessão do Supabase e o `sessionStorage`.
- **Etapas:** `type Etapa = 'conexao' | 'cerebro' | 'despertar' | 'conversa' | 'preparando'` em `src/features/onboarding/estado.ts`, junto com o `useOnboarding()`, que guarda a etapa, as escolhas sem segredo, as respostas e o `ultimos4`.
- **Funções de servidor** (`createServerFn`, em arquivos `*.functions.ts` dentro de `src/features/servidor/`):
  - `validarChaveIA({ provedor: 'anthropic'|'openai'|'openrouter', chave, modelo, workspaceId? })` devolve `{ ok: true, ultimos4 }` ou `{ ok: false, erro: 'chave_invalida'|'sem_permissao'|'sem_credito'|'workspace_necessario'|'modelo_indisponivel'|'provedor_fora'|'tempo_esgotado', mensagem }`. Tempo limite de 10 s. Os endpoints e os cabeçalhos seguem `docs/pesquisa-motores-ia.md` (com a conferência valendo sobre a pesquisa).
  - `validarConexao({ gateway: 'meta'|'zernio'|'lovable'|'zapi'|'evolution', campos })` devolve `{ ok: true, rotulo }` (número ou instância) ou `{ ok: false, erro: 'credencial_invalida'|'nao_encontrado'|'instancia_desconectada'|'servidor_inacessivel'|'tempo_esgotado'|'nao_suportado', campo?, mensagem }`. Os endpoints seguem `docs/pesquisa-gateways-whatsapp.md`.
  - `mensagem` é um texto humano em pt-BR que diz o que corrigir.
- **Dados:** `src/features/ia/modelos.ts` (provedor, id, nome, perfil, preço de entrada e saída, `recomendado`) e `src/features/onboarding/roteiro.ts` (as 8 perguntas, o campo de cada uma e as reações fixas).
- **Componentes base:** `src/components/subido/*` (copiados) e `src/components/nina/NinaSimbolo.tsx` (`estado`, `tamanho`).

## Tasks

| # | Tipo | O quê | Arquivos | Aceite (o agente roda sozinho) |
|---|---|---|---|---|
| F1 | fundação | Visual Subido, NinaSimbolo e logos | `src/styles/subido.css`, `src/styles.css`, `src/routes/__root.tsx` (só o link das fontes), `src/components/subido/`, `src/components/nina/`, `public/logos/` | `bun run build` e `bun run test` passam; teste renderiza o NinaSimbolo nos 5 estados; nenhum import de fora de `src/` |
| F2 | fundação | Funções de servidor e dados | `src/features/servidor/`, `src/features/ia/modelos.ts`, `src/features/onboarding/roteiro.ts` | Testes com `fetch` simulado: cada provedor e gateway mapeia 200, 401, 403, 404, 429, 5xx e tempo esgotado para o erro certo; teste prova que a chave não aparece em nenhuma mensagem nem em erro lançado |
| F3 | fundação | Rotas, sessão e estado | `src/routes/` (exceto `__root.tsx`), `src/features/onboarding/estado.ts`, `src/features/onboarding/Onboarding.tsx` (esqueleto), `src/features/plataforma/Layout.tsx` (esqueleto) | `src/test/app-routing.test.tsx` cobre todas as rotas; teste do redirecionamento de `/`; build passa |
| C1 | construção | Criar conta e entrar, e a transição do login (E6) para a conexão | `src/features/conta/` | Build e testes; print em 1440 e 390 |
| C2 | construção | Etapa conexão: escolhas centralizadas, acordeão (E3), campos por gateway, validação real e logo girando (E4) sem cabeçalho, com erro | `src/features/onboarding/conexao/` | Idem, mais um teste do formulário de cada gateway |
| C3 | construção | Etapa cérebro: motores, modelos, chave, validação grande e check que vira a Nina | `src/features/onboarding/cerebro/` | Idem |
| C4 | construção | Despertar e conversa: voo do símbolo, chat (E4), roteiro e painel editável | `src/features/onboarding/despertar/`, `src/features/onboarding/conversa/` | Idem, mais um teste do roteiro (8 respostas preenchem os 8 campos) |
| C5 | construção | Preparando e ida para a plataforma (E6), casca com as 7 áreas vazias, tour e botão do canto com atalhos | `src/features/onboarding/preparando/`, `src/features/plataforma/`, `src/routes/app*` (conteúdo) | Idem |

## Execução

- **Fundação:** F1, F2 e F3 em paralelo (arquivos diferentes), com opus 5.5 high e 1 revisor por task contra este contrato.
- **Construção:** C1 a C5 em paralelo, com opus 5.5 medium (sobe se falhar). Cada task só toca os seus arquivos; quem precisa encaixar no orquestrador pede isso no relatório, e a sessão principal integra. Começa quando a fundação passar na revisão e a correção do F estiver publicada.
- **Revisão final:** 1 revisor de front (xhigh) e 1 de fidelidade ao F (xhigh), depois o corretor (high) e a checagem (medium).
- **Sessão principal:** integração, build e testes completos, e os prints em 1440 e 390. Os prints usam o `vite preview` em 127.0.0.1 e o Chromium headless que já está na VM (OK do Davi em 28/10/2026).
- **Teste do Davi:** na prévia do Lovable, depois do commit e do push que ele mandar.
- **Agentes:** sem MCP, ssh, docker, sudo, curl, git nem instalação; o relatório fecha com `acoes_com_efeito`.
- **Onda 2:** spec própria, depois da decisão do Vault e da aplicação do banco.
