# Spec: ajustes do onboarding da Nina (rodada 2)

Pedido do Davi em 29/10/2026; as perguntas foram fechadas com "ok" no mesmo dia. A base é o onboarding da onda 1 (`docs/spec-onboarding-nina.md`), que já está na `main`. A referência visual continua sendo o F (`F-Final.dc.html`, ver `scratchpad/construcao/contexto.md`), salvo onde esta spec manda diferente. Nada muda no banco.

## Decisões

**Do Davi**
1. **WhatsApp**
   - 1a: os campos de ids e chaves ficam em 2 colunas quando o cartão tiver largura.
   - 1b: cada provedor ganha um selo de dificuldade:
     - **Fácil**: conector do Lovable, Zernio e Z-API;
     - **Médio**: Evolution (precisa de servidor próprio);
     - **Difícil**: API oficial da Meta.
2. **Cérebro**
   - 2a: textos dos três motores mais claros, dizendo quais modelos cada um tem; a OpenRouter fica como "modelos de vários fabricantes".
   - 2b: a lista de modelos vem do provedor, na hora, pela função `listarModelos`.
     - A OpenRouter não precisa de chave: a lista abre já com a busca.
     - Na Anthropic e na OpenAI o campo da chave vem ANTES da lista, e buscar a lista já confere a chave.
     - Só entram modelos de texto, e os modelos ficam em 2 colunas quando der.
     - Preço: o que o provedor informar; senão, o da lista curada quando o modelo estiver nela; senão, sem preço.
     - O selo "Recomendado" vem da lista curada.
   - 2c: o resultado diz, em linguagem simples, qual modelo a Nina vai usar, sem a chave e sem "••••".
   - 2d: depois do "Próximo", o check vira de novo o logo da IA escolhida.
     - O logo desliza para a esquerda.
     - De trás dele surge a Nina em preto e branco (o estado "dormindo"), indo para a direita.
     - Os dois se fundem e a Nina ganha cor (estado "acordada").
     - Ela voa para o "Oi, eu sou a Nina".
3. **Conversa**
   - 3a: as falas ficam em balões no formato do WhatsApp (com a pontinha), nas cores da Nina, sem horário e sem os "vistos": a Nina à esquerda em branco, a pessoa à direita em azul-marinho.
   - 3b: no fim, a Nina diz "Se você quiser alterar algum campo, clique nele e altere".
     - Clicar numa linha do resumo vira uma caixa de texto no próprio chat, com "Salvar" (Enter também salva) e "Cancelar".
     - Campo vazio não salva.
   - 3c: o painel "O que eu já sei" fica só para leitura e não cresce no fim.
4. **Preparo**
   - 4d (pedido do Davi durante a rodada): no fim, quando a Nina absorve as bolinhas e fala a frase final, todo o resto da tela some (título, subtítulo, passos, fio e contador). Fica só o símbolo e a fala dela, grande e centralizada, no mesmo estilo do "Oi! Eu sou a Nina." do despertar.
   - 4a: sai o brilho azul do fundo.
   - 4b: o texto só aparece depois que a bolinha pousa no centro, como fala dela: o símbolo no estado "fala" e o texto aparecendo aos poucos.
   - 4c: no fim, as bolinhas do fio são sugadas para dentro dela, e ela fala "Tudo pronto, agora vou te mostrar como a plataforma funciona.". Depois, a ida para a plataforma e o tour seguem como hoje.
5. **Gerais**
   - a: nada pode "sair do eixo" ao clicar: nada de deslocamento lateral quando um cartão abre ou fecha.
   - b: o símbolo da Nina, o check e o disco da validação nunca podem ficar desalinhados do lugar deles, mesmo com a página rolada ou com um cartão que acabou de abrir.

**Premissas**
- **Barra de rolagem:** a causa principal do "sai do eixo" é a barra que aparece e some. Já está resolvida com `html { scrollbar-gutter: stable }` em `src/styles/subido.css`. Cada área procura e corrige as outras causas: largura que muda ao trocar de estado, transform ao clicar, conteúdo que empurra o cartão.
- **Medir só depois de rolar:** toda medição para voo ou para prender uma cena no lugar de um elemento passa por `rolarAteEMedir`, de `src/components/nina/VooNina.tsx`. Ela traz o alvo para a vista, espera a rolagem parar e só então mede. Os discos de validação e de cena ficam em posição fixa na tela enquanto a cena roda.
- **Textos novos:** quem escreve é o agente da área, no tom do F, e lista no relatório para o Davi aprovar.
- **Fora desta rodada:** gravar conexão, chave e Contexto no banco, e a IA de verdade (onda 2).

## Contratos

- **`listarModelos`:** `src/features/servidor/listar-modelos.functions.ts`, tipos em `listar-modelos.ts`, já escritos.
  - Entrada: `{ provedor, chave?, workspaceId? }`.
  - Saída: `{ ok: true, modelos: ModeloListado[], origem: 'provedor' | 'lista_curada' }` ou `{ ok: false, erro: ErroChaveIA, mensagem }`.
  - A chave nunca volta nem aparece em mensagem.
  - `origem: 'lista_curada'` só na OpenRouter fora do ar.
  - Exige sessão do Supabase.
  - Tempo limite de 10 s.
  - Hoje há um esqueleto que devolve a lista curada.
- **`FusaoNina`:** `src/features/onboarding/fusao/`, esqueleto já escrito.
  - Props: `{ logo: { src, alt, escura? }, origem: PontoNina, aoTerminar(ponto) }`.
  - É uma cena em posição fixa por cima da tela.
  - No fim chama `aoTerminar` com o ponto da Nina colorida. Quem chama faz `voo.pousar(ponto, 'acordada')` e `avancar()`.
  - Com movimento reduzido, termina na hora.
- **`rolarAteEMedir(alvo, { bloco? }) → Promise<PontoNina | null>`** e **`esperarRolagemParar()`:** em `VooNina.tsx`, prontos e testados.

## Tasks

| # | Tipo | O quê | Arquivos (só estes) | Aceite |
|---|---|---|---|---|
| F1 | fundação | `listarModelos` de verdade: Anthropic `GET /v1/models` (com paginação, `x-api-key`, `anthropic-version` e workspace), OpenAI `GET /v1/models` só com os modelos de texto, OpenRouter `GET /api/v1/models` pública com `output_modalities` de texto e preço por 1M. Une com a lista curada (preço, perfil, recomendado, casando pelo começo do id) | `src/features/servidor/` (listar-modelos*, um módulo puro novo), `src/features/ia/modelos.ts` (só se precisar), `src/test/r2-listar-modelos.test.ts` | Testes com fetch simulado: cada provedor mapeia 200 (com filtro e união), 401, 403, 429, 5xx e tempo esgotado; a OpenRouter fora cai na lista curada; a chave não aparece em nada |
| C1 | construção | 1a, 1b, 2a, 2b (tela), 2c, encaixe da `FusaoNina` no "Próximo" (no lugar do iaVira) e 5a/5b dentro da lista (palco da validação e chegada do login) | `src/features/onboarding/lista/`, `conexao/`, `cerebro/`, `src/test/c2-*` | Testes da área, incluindo 2 colunas por classe ou estrutura, selos, chave antes da lista, lista vinda da função (simulada) e erro de chave; sem erro de tipo |
| C2 | construção | 2d: a cena `FusaoNina` e a chegada no despertar (mede com `rolarAteEMedir`) | `src/features/onboarding/fusao/`, `despertar/`, `src/test/r2-fusao.test.tsx`, `src/test/c4-despertar.test.tsx` | Teste da sequência (estados e `aoTerminar` com o ponto final) e do movimento reduzido |
| C3 | construção | 3a, 3b, 3c e 5b na chegada do chat | `src/features/onboarding/conversa/`, `src/test/c4-conversa.test.tsx` | Testes: balões, editar no chat (salvar, cancelar, vazio), painel sem edição |
| C4 | construção | 4a, 4b, 4c | `src/features/onboarding/preparando/`, `src/test/c5-preparando.test.tsx` | Testes: texto só depois do pouso, a frase final, depois avançar |
| C5 | construção | 5a e 5b fora das etapas: casca, conta, plataforma (chegada e tour), VooNina | `src/features/onboarding/Onboarding.*`, `src/features/conta/`, `src/features/plataforma/`, `src/components/nina/VooNina.*`, `src/styles/subido.css`, `src/test/c1-*`, `src/test/c5-plataforma*`, `src/test/voo-nina.test.tsx` | Testes da área; lista no relatório as causas de "sair do eixo" que achou fora dos seus arquivos |

## Execução

- **Paralelo:** F1, C1, C2, C3, C4 e C5 rodam em paralelo; os arquivos não se cruzam e os contratos já estão no código. F1 tem 1 revisor contra o contrato (fundação), depois uma correção se houver achado.
- **Modelos e esforço:** F1, C1 e C2 com opus high (as maiores ou mais delicadas); C3, C4 e C5 com opus medium.
- **Sessão principal:** integração, build, testes e prints em 1440 e 390 px.
- **Revisão final:** 1 revisor por área, mais 1 só de eixo e alinhamento e 1 de segurança da lista de modelos, todos xhigh. Depois corretores por área (high) e checagem (medium).
- **Agentes:** sem MCP, git, rede, servidor, build nem instalação; o relatório fecha com `acoes_com_efeito`.
