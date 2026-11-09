# Login A · Presença em código (spec e plano)

01/11/2026. A referência visual e de tempos é o protótipo escolhido, em [docs/mockups/conta/Login-A-Presenca.dc.html](mockups/conta/Login-A-Presenca.dc.html), na rodada 4 (a mesma do quadro KH97):
- CSS do palco: linhas 73–151 e 214–229.
- A Nina gigante: inclinação e tremor, linhas 469–583.
- Medidas e recortes: linhas 452–467 e 791–848.
- Entrada: linhas 956–1018.
- Troca de tela: linhas 1020–1035.
- Passagem: linhas 1091–1159.

O protótipo especifica o comportamento; não é código para copiar como está.

## Decisões

**Do Davi (01/11):**
1. **Depois do Entrar:** a passagem do protótipo termina no símbolo `carregando` de 96 px no centro, sem legenda, e a tela de destino aparece no lugar dele. Não há voo, porque a plataforma, quando recebe o símbolo voando, abre o tour do fim do onboarding.
2. **A entrada de 2,2 s:** toca toda vez que o login abre (primeira visita, recarregar, depois do Sair) e nunca na troca entre Entrar e Criar conta.
3. **O e-mail digitado:** vai junto na troca de tela. A senha nunca vai.

**Do protótipo aprovado nas rodadas 3 e 4:**
- A bola fica parada, sem brilho e sem respiração.
- A troca de tela não tem movimento: só a bola cresce ou diminui em 480 ms até o tamanho do cartão novo, e o mesmo vale quando aparece um erro.
- O mouse inclina a bola de leve, no máximo 4 px e 2°, e ela volta 1,2 s depois que o mouse para.
- A bola treme (mola de 6 px, ~0,5 s) só na senha errada do Entrar.
- O canto de baixo à esquerda do cartão é reto.
- "Nina" aparece pequeno acima do título.
- Subtítulo do Criar conta: "Depois você conecta o WhatsApp e acorda a Nina, a vendedora que vai atender os seus leads."

**Premissas:**
- P1. **Rota:** Entrar e Criar conta ficam sob a rota de layout sem caminho `src/routes/_conta.tsx`, para a bola não remontar na troca. Os endereços continuam `/entrar` e `/criar-conta`.
- P2. **Fim do Criar conta:** o próprio palco faz o fim, no mesmo quadro em que esconde a bola: `voo.pousar(centro, "carregando", { metamorfose: true })` e `voo.legenda({ titulo: "Preparando o seu espaço", detalhe: detalheContaCriada(nome) })`. A rota troca 660 ms depois, a mesma folga de hoje entre a legenda e a troca. A etapa WhatsApp recebe o símbolo como hoje, e nada muda no onboarding.
- P3. **Fim do Entrar:** o palco mostra o carregando dele (um `NinaSimbolo`) no ponto medido. 660 ms depois, a tela navega para "/". O carregando some quando o palco desmonta.
- P4. **Botão:** nas duas telas, ele gira pelo menos 380 ms (`TEMPO_GIRO_MS`) antes de a passagem começar.
- P5. **Movimento reduzido** (ou navegador sem `Element.prototype.animate`):
  - tudo fica parado desde o primeiro quadro;
  - a troca de tela não anima;
  - o Criar conta vai direto ao onboarding, com o foco na primeira opção, e o Entrar vai direto para "/", como hoje.
- P6. **Tamanho da bola:**
  - no computador, 86% da altura, com teto de 960 px e 1,5× a largura;
  - no celular (< 600 px), 92% da altura, com teto de 2× a largura;
  - nunca menos que a diagonal do cartão + 96 px;
  - no celular, a altura de referência só cresce enquanto a largura não muda, para o teclado aberto não encolher a bola.
- P7. **Primeira pintura:** inclusive a do servidor, nasce com `data-fase="inicio"`, que esconde a bola e o cartão. O efeito de montagem escolhe entre a entrada e o estado assentado, e o cartão inteiro nunca pisca antes da entrada.
- P8. **Foco:**
  - focar um campo, enviar ou trocar de tela durante a entrada assenta a tela na hora;
  - na troca, o foco vai para o título da tela nova;
  - da passagem em diante, o cartão fica `inert`.
- P9. **Cartão que muda de altura:** "Confira seu e-mail" e todos os erros usam o mesmo cartão, e a bola acompanha a altura nova.
- P10. **Sem biblioteca nova:** só CSS Modules e Web Animations API. Os parâmetros de print do protótipo (`?tela`, `?cena`, `?reduzido`) não entram no app.
- P11. **Onde o código é feito:** numa worktree (`/tmp/wt-login-a`), e a sessão principal copia para `/work/fresh-start` quando os testes passam. Três `vite dev` de outras sessões leem essa pasta, e um import quebrado derruba as rotas de todos.

**Fora:** as propostas B e C; qualquer mudança no onboarding, na plataforma, em `VooNina`, em `NinaSimbolo` e em `src/components/subido/`.

## Contratos

### `src/features/conta/movimento.ts`

Funções puras e o laço da inclinação, sem React:

```ts
export const FOLGA_DISCO = 96;
export const CLIP_CHEIO = "inset(0px 0px 0px 0px round 28px 28px 28px 0px)";
export interface RefsDisco { larguraRef: number; alturaRef: number }
export function ladoDoDisco(
  janela: { largura: number; altura: number },
  cartao: { largura: number; altura: number },
  antes: RefsDisco,
): RefsDisco & { lado: number };                        // lado arredondado, regras de P6
export function insetPonto(t: number, r: number, b: number, l: number, lado: number): string;
export function clipCentro(cartao: { width: number; height: number }, lado: number): string;
export interface MovimentoNina {
  olhar(nx: number, ny: number): void; recentrar(): void; tremer(): void; acalmar(): void;
  deslocamento(): { x: number; y: number }; repor(): void; pintar(): void; pausar(): void; retomar(): void;
}
export function criarMovimentoNina(alvo: () => HTMLElement | null, parado: () => boolean): MovimentoNina;
```

`criarMovimentoNina` faz o mesmo que o `criarNina` do protótipo: as mesmas constantes, o requestAnimationFrame só enquanto algo se mexe e pausa com a aba escondida.

### `src/features/conta/PalcoConta.tsx` (+ `PalcoConta.module.css`)

```ts
export const ESPERA_NO_CENTRO_MS = 660;
export const IDS_PALCO = { cena: "palco-cena", disco: "palco-disco", cartao: "palco-cartao" } as const;
export type OpcoesPassagem = { voo: true; legenda: LegendaVoo } | { voo: false };
export interface ControlePalcoConta {
  email: string;                           // o e-mail compartilhado entre as telas
  definirEmail: (valor: string) => void;
  tremer: () => void;                      // não faz nada com movimento reduzido
  assentar: () => void;                    // corta a entrada se ela estiver tocando
  passagem: (opcoes: OpcoesPassagem) => Promise<boolean>;
}
export function PalcoConta(props: { children: ReactNode }): JSX.Element;
export function usePalcoConta(): ControlePalcoConta;  // sem provedor: email "", tremer e assentar não fazem nada, passagem → false
```

**DOM:**
- `main#palco-cena[data-identidade="subido"]`, com `data-fase` ∈ inicio | entrada | abrindo | aberto | passagem | absorvido | fim. A fase é escrita direto no elemento, no mesmo instante das animações. No JSX, o valor é o fixo `"inicio"`.
- Dentro do `main`: a bola, decorativa (`aria-hidden`), com `#palco-disco`, a noite, o ponto e o ponto azul.
- Depois, a sombra e o `#palco-cartao`, com os `children` e o véu.
- A bola, o ponto e o véu usam os tokens de `subido.css`, sem redefinir nenhum.

**Entrada:**
- Começa na montagem.
- Usa os tempos e as curvas do protótipo: bola em 1250 ms; cartão abrindo aos 1050 ms, em 760 ms; véu de 72% a 87%; blocos de 380 ms a cada 70 ms; termina por volta de 2,2 s em "aberto".
- Os blocos são `[data-bloco="0"]`, `[data-campo]` (bloco 1, que o `Campo` já marca), `[data-bloco="2"]` e `[data-bloco="3"]`.

**Depois da entrada:**
- Um ResizeObserver no cartão anima a bola de `scale(D0/D)` para 1, em 480 ms com `cubic-bezier(0.16, 1, 0.3, 1)`, quando o lado muda 1 px ou mais. O redimensionamento da janela ajusta na hora.
- O ponteiro (só mouse e caneta) inclina a bola. Ela volta 1,2 s depois ou quando o ponteiro sai da janela.
- Na troca de filho (o caminho da rota muda), o palco assenta se estiver na entrada e foca o `h1` do cartão. Na primeira montagem, não foca.

**`passagem`:**
- Devolve `false` sem mexer em nada nestes casos: movimento reduzido, sem WAAPI, sem provedor, palco desmontado ou passagem já em curso.
- Fora disso, segue o protótipo: tira o foco do campo, deixa o cartão `inert`, acalma a inclinação, apaga o conteúdo em 180 ms e fecha o cartão no ponto em 520 ms, com o véu de 35% a 70%.
- Depois vem "absorvido": a bola vai ao centro da janela e encolhe até 96 px em 860 ms, com `cubic-bezier(0.7, 0, 0.2, 1)`. O ponto vai de 0,88 a 1, e a noite e o ponto azul acendem nos últimos 18%.
- No fim, o palco mede o centro do disco. Se a medida vier com largura 0, usa o centro da janela. O resultado é `{ x, y, tamanho: 96 }`:
  - com `voo: true`, o palco faz o `pousar` e a `legenda` de P2;
  - com `voo: false`, mostra o carregando próprio de P3, com rótulo "Nina, carregando".
- No mesmo quadro, `data-fase="fim"` esconde a bola e o cartão. Então resolve `true`.
- Se o palco desmontar no meio, tudo é cancelado e a promessa resolve `false`.

**Animações:** só `el.animate(quadros, opções)`, `anim.cancel()` e os eventos `finish` e `cancel`, para os testes poderem simular. Tudo pode ser cancelado no desmontar: o StrictMode do dev monta, desmonta e monta de novo, e a segunda montagem tem de tocar a entrada limpa.

### `src/features/conta/CartaoConta.tsx` passa a ser só o conteúdo

```ts
export function CartaoConta(props: { idTitulo: string; titulo: ReactNode; subtitulo: ReactNode;
  anuncio?: string; refTitulo?: Ref<HTMLHeadingElement>; children: ReactNode }): JSX.Element;
```

- Monta `section[aria-labelledby]` > `p.sr[role=status]` > `div.cab[data-bloco="0"]` (com `p.nome` "Nina", `h1` e o subtítulo) > `children`.
- Saem `fase`, `my`, `FaseCartao`, `ID_CARTAO`, `ID_SIMBOLO` e o símbolo de 56 px. `CampoSenhaConta` fica igual.

### Rotas

- `src/routes/_conta.tsx`: `createFileRoute("/_conta")`, com `component` que renderiza `<PalcoConta><Outlet /></PalcoConta>`.
- `src/routes/_conta/entrar.tsx`: `"/_conta/entrar"`.
- `src/routes/_conta/criar-conta.tsx`: `"/_conta/criar-conta"`.
- Apagar `src/routes/entrar.tsx` e `src/routes/criar-conta.tsx`.
- O `src/routeTree.gen.ts` sai do gerador (`bun <scratchpad>/gerar-arvore.ts /tmp/wt-login-a`), nunca à mão.

## Tasks

| # | Etapa | Arquivos | Critério de aceite (sim/não) |
|---|---|---|---|
| F1 | fundação | `movimento.ts`, `PalcoConta.tsx`, `PalcoConta.module.css` (em `src/features/conta/`) e `src/test/c1-palco-conta.test.tsx` | `bunx tsc --noEmit` com 0 erro e o teste novo passando. O teste cobre sete casos, listados abaixo da tabela. |
| R1 | revisão da fundação | — | O diff confere com este contrato e com o protótipo. Se apontar problema, 1 corretor arruma e o R1 confere de novo. |
| C1 | construção | `CartaoConta.tsx`, `CartaoConta.module.css`, `Entrar.tsx`, `CriarConta.tsx`, `index.ts`, as 3 rotas novas, as 2 apagadas, `routeTree.gen.ts` (gerado) e os testes `c1-conta.test.tsx`, `app-routing.test.tsx` e `f3-arvore-rotas.test.tsx` | `bunx tsc --noEmit` com 0 erro e `bunx vitest run` inteiro passando (base: 59 arquivos e 1495 testes). O `c1-conta` monta o palco de verdade como layout e cobre seis casos, listados abaixo da tabela. |

Os sete casos do teste da F1:
1. `ladoDoDisco` com estas medidas:
   - 1440×900 e cartão de 424×440 dá 774;
   - 1440×900 e cartão de 424×628 dá 854;
   - 390×844 e cartão de 358×560 dá 776;
   - de 390×844 para 390×500 (o teclado abriu) não encolhe;
   - com a largura nova, a altura de referência recomeça.
2. Com movimento reduzido, `data-fase` fica "aberto" já na montagem.
3. Com WAAPI falsa e timers falsos, a fase vai de inicio a entrada e chega em "aberto" em cerca de 2,2 s, também dentro de `<StrictMode>`.
4. O e-mail vai junto na troca entre duas telas filhas.
5. `passagem` devolve `false` sem WAAPI ou com movimento reduzido. Com WAAPI falsa, devolve `true`:
   - com `voo: true`, chama `voo.pousar({ x, y, tamanho: 96 }, "carregando", { metamorfose: true })` e a `legenda`;
   - com `voo: false`, mostra "Nina, carregando".
6. Trocar de filho durante a entrada assenta e foca o `h1` novo.
7. `tremer` não anima com movimento reduzido.

Os seis casos do `c1-conta` na C1:
1. O fluxo do Criar conta até /onboarding, com o pouso no centro e a legenda.
2. O fluxo do Entrar até "/", sem voo e com o carregando próprio.
3. A senha errada faz a bola tremer.
4. O e-mail vai junto nos dois sentidos, e a senha não.
5. Os casos de hoje continuam: confira seu e-mail, e-mail já cadastrado, senha fraca, sem internet, progresso por conta e movimento reduzido.
6. O subtítulo novo.

## Execução

- **F1 sozinha:** todo o resto depende do contrato em código.
- **R1 em seguida.** Se ela apontar problema, 1 correção e 1 conferência.
- **C1 depois:** precisa do palco pronto para os testes passarem.
- **Em paralelo com a F1 e a C1**, a sessão principal monta as cenas de print do app, com o Supabase respondido no próprio print.
- **Prints, pela sessão principal**, depois de copiar para `/work/fresh-start`. Saem em 1440 e 390 px:
  - a entrada em quadros;
  - a troca Entrar ↔ Criar conta;
  - o erro de senha;
  - a passagem do Criar conta até a etapa WhatsApp;
  - a passagem do Entrar até o destino;
  - o movimento reduzido;
  - o celular com a página rolada.
- **Revisão final:** 1 revisor de front (xhigh) com o diff e os PNGs, depois 1 corretor (high) e a conferência do que foi corrigido (medium). No máximo 2 rodadas.
- **Commit e push:** só pela sessão das telas, com ordem do Davi.
