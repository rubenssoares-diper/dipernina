# Spec + plano: a tela de Contexto em código (30/10/2026)

O desenho é o protótipo **Contexto 6**: `.kit-contexto-r3/mockups-plataforma/project/Contexto-6.dc.html`, com os briefings `briefing-contexto-r5.md` (manda) e `briefing-contexto-r4.md`, na mesma pasta `regras/`. Os prints de referência estão em `.kit-contexto-r3/mockups-plataforma/regras/prints-ctx6/r2/`. A pasta do kit fica fora do git: ninguém a edita.

## Decisões
**Do Davi (perguntas fechadas em 30/10):**
1. **Dados de exemplo**, como no Chat, no Kanban e na Configuração.
   - O Contexto tem um provedor próprio, com os tipos de `contexto_versoes`: para ligar ao banco depois, basta trocar o provedor.
   - Anexos, "A Nina aprendeu" e "Ensinar" ficam simulados, como no protótipo.
   - Sem migration.
2. **Só arquivos novos:** `src/features/plataforma/contexto/**` e os testes `src/test/t5-contexto-*.test.ts(x)`. Fora deles, só se troca `src/routes/app/contexto.tsx`.
   - Ninguém mexe em `Layout.tsx`, `papel.tsx`, `exemplo/**`, `comum/**`, `areas.ts`, `atalhos.ts`, `tour.ts`, `vistas/**`, `Plataforma.module.css`, `components/**`, nos testes dos outros, nem no que a outra sessão está mudando (`chat/`, `contatos/`, `dashboard/`).
   - O `VistaContexto` continua existindo, porque os testes c5 dependem dele.
3. **Sem "Ver como" na tela.** O papel vem de `usePapel()` (`plataforma/papel.tsx`), e a visão do atendente só se prova nos testes, com `ProvedorPapel inicial="atendente"`.
4. **Entrada:** completa na 1ª visita da sessão (cerca de 3 s). Nas seguintes, curta (cerca de 0,6 s): os discos já aparecem separados e só as curvas se desenham.

**Premissas (minhas):**
- **Desenho:** fiel ao Contexto 6 (mapa, seção em 3 colunas, peça que ensina, histórico, saída rápida, celular), com o **vão entre os discos em uns 50% do vão do 6**, ainda com uma fresta de fundo.
- **Largura:** a da casca (na faixa de 1440, cerca de 1.136 px úteis).
- **Estado:** fica numa loja do próprio Contexto, no nível do módulo. Sobrevive à troca de área, não ao recarregar, como o modo exemplo.
- **Voo:** usa `useVooNina` (`components/nina/VooNina`). O botão do canto (`#nina-gatilho`) se esconde por DOM, como o Dashboard faz (`dashboard/versoes/a/useVoo.ts`, só leitura e sem importar).
- **Textos da casca:** `atalhos.ts`, `areas.ts` e `tour.ts` ainda dizem "só leitura". Ficam como estão, para a outra sessão.

**Fica fora:** banco, migration, IA de verdade (o "Ensinar" usa palavras-chave; o "aprendeu" é texto fixo por tipo de arquivo), upload real, `vite build` e `vite dev` pelos agentes, e commit.

## Contratos
**Arquivos e assinaturas** (todos em `src/features/plataforma/contexto/`; o corpo é escrito na execução):
- `tipos.ts`:
  - `ChaveCampo` (as 8 chaves do banco) e `GrupoId = "oferta" | "conversa" | "livres"`.
  - `CAMPOS: readonly InfoCampo[]` com `{ chave, rotulo, grupo, icone, ajuda }` (`ajuda` vira o texto do campo vazio e o placeholder), na ordem do 6: oferta = empresa_oferta, cliente_ideal, preco, diferenciais; conversa = tom_voz, quando_passar_humano, objecoes, horario.
  - `ItemLivre = { pergunta: string; resposta: string }`: o formato que `mensageria/ia/instrucoes.ts` lê. **Nunca** `{p, r}`.
  - `Anexo = { id; tipo: "arquivo" | "link"; nome; detalhe; aprendeu; estado: "lendo" | "pronto" }`.
  - `VersaoContexto = { numero; origem: Enums<"contexto_origem">; quem; criadoEm (ISO); restauradaDe?; resumo; campos: Record<ChaveCampo, string>; itens: ItemLivre[]; anexos: Record<ChaveCampo, Anexo[]> }`.
  - `Alvo = ChaveCampo | \`livre-${number}\` | "livre-novo"`.
  - `Rascunho = { texto?; extras?: string[]; anexos?: Anexo[]; pergunta?; resposta? }`.
  - `Situacao = "sabe" | "vazio" | "nao_salvo"`.
  - `ErroContexto = "sem_permissao" | "vazio" | "nao_encontrado" | "versao_antiga" | "ocupado"` (`ocupado`: já existe uma pergunta nova sem salvar).
  - `ResultadoContexto = { ok: true; versao?: number } | { ok: false; erro: ErroContexto }`. Nunca lança.
- `regras.ts` (funções puras):
  - `situacao(estado, alvo)`, `contagem(versao)` (campos com conteúdo, itens, anexos), `resumoDaVersao(antes, depois)` e `rotear(texto): ChaveCampo | "livre" | null`, que porta as palavras-chave do protótipo; um texto que termina em "?" vira item livre;
  - `quando(iso, agora)`: "Hoje, 18:20" ou "28/10, 18:20", em America/Sao_Paulo, usando `comum/tempo.ts` (só importar);
  - `paraLinhaDoBanco(versao): Pick<TablesInsert<"contexto_versoes">, ChaveCampo | "itens" | "origem">`.
- `dados.ts`: as 6 versões do protótipo (v1 onboarding … v5 restauração da 3, v6 edição atual). A v6 tem 6 de 8 campos (objecoes e horario vazios), 3 itens livres e 3 anexos, com os textos copiados do `Contexto-6.dc.html`.
- `loja.ts`:
  - `useContexto(): { estado: EstadoContexto; acoes: AcoesContexto }`, sobre `useSyncExternalStore`, e `reiniciarContexto(inicial?)` para os testes.
  - `EstadoContexto = { versoes (da mais nova para a mais velha); vendo: number | null; rascunhos: Partial<Record<Alvo, Rascunho>>; jaEntrou: boolean }`.
  - `AcoesContexto`: `editarTexto`, `mandar(alvo, texto | {arquivo} | {link})` (o anexo nasce "lendo" e fica "pronto" em uns 1,2 s; com movimento reduzido, na hora), `removerAnexo`, `descartar(alvo)`, `salvar(alvo)` (cria a versão N+1 "edicao" e devolve `versao`), `novoItem`, `editarItem`, `removerItem` (cria versão), `ensinar(texto)` (devolve `{ alvo | null }` e põe o texto no rascunho), `verVersao(n)`, `voltarParaAtual()`, `restaurar(n)` (cria versão "restauracao", com `restauradaDe = n`) e `marcarEntrada()`.
  - Toda ação que grava confere `usePapel().papel === "admin"` e que não há versão antiga na tela. Se não, devolve `sem_permissao` ou `versao_antiga`. A exceção é `restaurar`, que vale justamente vendo a versão antiga, porque o botão fica na faixa dela. Salvar sem mudança devolve `vazio`.
- `Pilha.tsx`: os 3 discos em CSS 3D. Props:
  - `fase: "plano" | "inclinada" | "separada" | "recolhida"`, `d` (diâmetro), `dormindo`, `destaque: GrupoId | null`;
  - `aoClicarDisco(g)`, `aoClicarPeca()` (só admin);
  - expõe os hubs com os ids `ctx-hub-oferta | conversa | livres` e o `id="ctx-pilha"`.
  - Exporta também `Disco` (um disco só, com `grupo`, `d` e `comPeca`) para a seção e para os discos pequenos.
- `voo.ts`: `useEntradaESaida({ alvo: RefObject, primeiraVez })` faz o voo do `#nina-gatilho` até o centro da pilha (950 ms) e devolve a fase para a `Pilha`. Ao desmontar, faz a saída rápida (uns 300 ms) para o canto sem segurar a navegação. O botão do canto sempre volta (`finally`), e com movimento reduzido nada voa.
- **Telas:** `Mapa.tsx`, `Secao.tsx` (com `Editor.tsx`), `Ensinar.tsx`, `Historico.tsx` e `TelaContexto.tsx`, mais o `index.ts`, que exporta `TelaContexto`. Os CSS Modules ficam ao lado, com `estilos.ts` tipado (`Classes<…>`, como em `vistas/estilos.ts`) e só os tokens `--sb-*`, `--via-*` e `--app-*`.

**Ganchos:** os mesmos `data-*` e ids do `briefing-contexto-r5.md` (tabela "Ganchos"), menos `data-ver` e `data-menu`. O h1 é `idTituloArea("contexto")`, dentro de `VistaArea area="contexto"`.

## Tasks
| # | Tipo | Arquivos | Critério de aceite (o agente roda e dá sim ou não) |
|---|---|---|---|
| F1 | Fundação | `tipos.ts`, `regras.ts`, `dados.ts`, `loja.ts`, `src/test/t5-contexto-loja.test.ts` | `npx vitest run src/test/t5-contexto-loja.test.ts` passa, cobrindo: salvar cria a v7 "edicao"; o atendente recebe `sem_permissao` e nada muda; restaurar a 3 cria a v7 "restauracao" com `restauradaDe` 3; `rotear` acerta os exemplos do protótipo e "…?" vira livre; `quando` às 23:30 em São Paulo de 29/10 diz "29/10" (virada de dia, sem `toISOString`); `paraLinhaDoBanco` gera itens `{pergunta, resposta}`; 1.000 salvamentos seguidos em menos de 1 s. `npx tsc --noEmit -p .` sem erro em `contexto/**` |
| F2 | Fundação | `Pilha.tsx` (+css), `voo.ts`, `src/test/t5-contexto-pilha.test.tsx` | O teste monta a `Pilha` nas 4 fases e confere `#ctx-pilha`, os 3 hubs, os botões `data-camada`, `data-acao="peca"` só com `aoClicarPeca`, e o `Disco` com e sem peça. O `voo.ts` com `VooNina` simulado esconde e sempre devolve o `#nina-gatilho` (até se o voo falhar). tsc sem erro em `contexto/**` |
| C1 | Construção | `Mapa.tsx` (+css) | Teste `t5-contexto-mapa`: 8 `data-campo` nos 2 grupos, 3 `data-livre` mais o `novo`, 3 `data-grupo`; uma curva por campo e por cartão (`path` com `data-alvo`), contínua quando "sabe", tracejada quando "vazio" e clara quando "nao_salvo"; sem selo; hover no disco de baixo marca os cartões |
| C2 | Construção | `Secao.tsx`, `Editor.tsx` (+css) | Teste `t5-contexto-secao`: abrir pelo disco mostra o 1º item; pela linha, aquele item; `data-item` troca o editor; `data-trocar` troca a área; `anterior`/`proximo`; `voltar` e Esc chamam `aoVoltar`; o atendente não vê "Editar texto", a caixa, "Salvar" nem "Novo item livre"; "Salvar versão 7" chama `salvar` |
| C3 | Construção | `Ensinar.tsx`, `Historico.tsx` (+css) | Teste `t5-contexto-ensinar-historico`: ensinar "atendemos sábado das 9h" marca `horario` como "nao_salvo"; "…?" abre o item novo; texto sem casamento mostra os chips para escolher; o histórico lista 6 versões, "Ver esta versão" põe a tela em versão antiga, e "Restaurar" pede confirmação e cria a v7 |
| C4 | Construção | `TelaContexto.tsx` (+css), `index.ts`, `src/routes/app/contexto.tsx` | Teste `t5-contexto-tela`: na rota, o h1 `#area-contexto`; mapa ⇄ seção ⇄ mapa; a peça e o botão do cabeçalho abrem o mesmo balão (só admin); a 2ª montagem da sessão usa a entrada curta; com `matchMedia` de tela estreita, mostra a lista e o editor em tela cheia. `npx tsc --noEmit -p .` sem nenhum erro em `contexto/**` nem na rota, e `npx vitest run src/test/t5-contexto-* src/test/c5-*` passa |

## Execução
- **Fundação:** F1 e F2 rodam em paralelo (arquivos diferentes; o F2 só importa os tipos do F1, que ele espera ver prontos e, se faltarem, cria iguais ao contrato). Depois vem 1 revisor da fundação, com o diff contra este contrato.
- **Construção:** C1, C2 e C3 rodam em paralelo, cada um nos seus arquivos. O C4 (a tela que junta tudo e a rota) roda depois deles, porque importa os 3. Cada agente roda só os seus testes e o tsc filtrado para os seus arquivos: a outra sessão tem trabalho pela metade no repo.
- **Da sessão principal:**
  - os prints em 1440 e 390, com o `vite dev` numa porta livre e o OK do Davi;
  - o `vite build` uma vez, no fim, com aviso;
  - a revisão final (1 revisor de front, xhigh), seguida de 1 corretor e de uma checagem;
  - a lista exata dos arquivos para um eventual commit, que só sai com pedido do Davi.
