# Spec + plano: Equipe (opção B, "Quem está atendendo agora")

Fechada com o Davi em 01/11/2026: a escolha da opção B ("Opção B") e o "ok" ao 2º bloco de perguntas. O protótipo é a especificação visual e de comportamento, não código final: `docs/mockups/plataforma/Equipe-B-Atendendo.dc.html`, cópia da prancha do quadro KH97, versão 10. Ele abre por `file://` com o `artifact-type/dc-runtime.js` do quadro salvo como `support.js` na mesma pasta (memória "Prints na VM"). Em 390 px, o layout vem das media queries do mesmo arquivo.

## Decisões

**Do Davi**
1. **Visual da opção B.** À esquerda, a fila "Precisam de você". À direita, um cartão por pessoa, com as conversas que estão com ela e os botões à vista. "Convidar pessoa" abre uma gaveta lateral com e-mail e papel.
2. **O que conta como conversa da pessoa.** Contam todas as conversas com ela, inclusive as de leads em Ganho e Perdido, como no filtro "Com a equipe" do Chat. Desativar devolve todas para "Precisam de você", e a confirmação diz quantas são.
3. **O próprio papel.** Ninguém troca o próprio papel nem desativa a própria conta: outro admin faz isso. Os botões ficam bloqueados e explicam por quê, e o último admin tem uma explicação própria.
4. **Tamanho do cartão.** O cartão mostra até 5 conversas, a de mensagem mais recente primeiro. "Ver mais N" abre o resto no próprio cartão.
5. **Link para o Chat.** A fila fica na Equipe, e cada conversa, na fila e nos cartões, abre no Chat.
6. **Premissas aceitas:**
   - O atendente vê a fila e os cartões sem os convites pendentes, sem botões e sem "Convidar pessoa", com a nota "Só um admin convida pessoas, troca o papel e desativa.".
   - Reativar não devolve as conversas.
   - A conversa que voltou mostra "Estava com <nome>" na fila da Equipe, na lista do Chat e na etapa como chat do Kanban. Nos Contatos fica de fora (decisão 7).
   - O convite tem só e-mail e papel; o nome vem quando a pessoa cria a senha.
   - Os botões do convite são "Reenviar" e "Cancelar convite".
   - Não há "último acesso", porque o banco não guarda.

7. **Ajustes depois dos prints (02/11/2026, "ok" do Davi):**
   - o cartão de quem foi desativado fica sem a transparência do protótipo, que deixava o texto abaixo do contraste mínimo: só o avatar continua apagado, e o e-mail sobe para o cinza mais escuro;
   - no celular, os botões dos cartões e o "Ver mais" têm 44 px de altura, como o resto do app (no protótipo eram 40 e 36 px);
   - o "Estava com <nome>" fica fora dos Contatos, onde nenhuma conversa em espera mostra o motivo;
   - ficam também, fora do protótipo: o X para fechar o aviso curto (como nos Contatos) e o segundo clique de um duplo clique ignorado nos botões e no fundo do diálogo.

**Premissas técnicas**
- O código fica numa pasta nova, `src/features/plataforma/equipe/`, e a rota `src/routes/app/equipe.tsx` passa a usar `TelaEquipe`. `vistas/VistaEquipe.tsx` sai, pela orquestradora (F5).
- A tela fica no limite de 1.344 px, como as outras áreas, e não na largura toda.
- O convite fica numa lista nova do exemplo (`convites`): o banco não tem tabela de convites, e `membros.nome` é obrigatório.
- A visão do atendente só aparece nos testes, porque o exemplo fica sempre como admin (spec das telas, bloco 1, item 4). O `membroDoPapel` cai no 1º membro (o admin) quando não sobra atendente ativo: os testes da visão do atendente partem de um estado com a Marina ativa e atendente.
- Os avisos curtos ficam no canto, como os dos Contatos. Os ícones vêm do lucide-react, como no resto da plataforma.

**Fica de fora:**
- o e-mail de convite de verdade;
- gravar no banco (convidar, desativar e trocar o papel continuam em "Fica para quando ligarmos ao banco");
- o "Estava com" no Dashboard e na linha do tempo da conversa;
- o "Ver como".

## Contratos

### Fundação (exemplo/, comum/ e vistas/: da orquestradora; esta sessão manda o patch de F1 a F4)

**F1. `exemplo/tipos.ts`**
- Tipo novo, extra e sem tabela: `export interface Convite { id: string; email: string; papel: PapelMembro; convidado_por: string | null; enviado_em: string }`.
- `EstadoBase.convites?: Convite[] | undefined`. Ausente = nenhum convite.
- `Conversa.estavaCom?: string | null | undefined`: o id do membro que estava com a conversa quando ela voltou para a fila porque ele foi desativado.
- `ErroExemplo` ganha `"email_invalido" | "email_em_uso" | "ultimo_admin" | "proprio_membro"`.
- `AcoesExemplo` e `AcaoExemplo` ganham:
  - `convidarMembro(email, papel)`: o `id` do resultado é o do convite;
  - `reenviarConvite(conviteId)`;
  - `cancelarConvite(conviteId)`;
  - `trocarPapelMembro(membroId, papel)`;
  - `desativarMembro(membroId)`;
  - `reativarMembro(membroId)`.

**F2. `exemplo/reducer.ts`** Todas as ações são só do admin (`sem_permissao` para o atendente) e nunca lançam.
- **Convidar:**
  - o e-mail é aparado e passa para minúsculas;
  - sem o formato `x@y.zz`: `email_invalido`;
  - e-mail que já é de um membro (ativo ou não) ou de um convite: `email_em_uso`;
  - senão, cria o convite, com `convidado_por` = quem convida e `enviado_em` = agora.
- **Reenviar e cancelar convite:** reenviar grava `enviado_em` = agora; cancelar tira o convite da lista. Convite que não existe: `nao_encontrado`.
- **Trocar o papel e desativar:**
  - membro que não existe ou já está desativado: `nao_encontrado`;
  - o próprio membro: `proprio_membro`;
  - se deixaria a equipe sem admin ativo: `ultimo_admin` (como o gatilho `membros_ultimo_admin`). É só defesa: com "só o admin mexe" e "ninguém mexe em si mesmo", quem mexe num admin já é outro admin ativo, então nenhuma entrada chega nela e ela não tem teste;
  - trocar para o papel que a pessoa já tem: ok, sem mudar nada.
- **Desativar:** grava `ativo = false`. Toda conversa com `responsavel_id` do membro fica sem responsável, com `aguardando_humano_desde = agora`, `estavaCom` = id do membro e `atualizado_em = agora`. O modo e o motivo não mudam.
- **Reativar:** membro desativado volta com `ativo = true`, e as conversas não voltam. Membro que já está ativo: ok, sem mudar nada.
- **Validade do `estavaCom`:** só vale enquanto a conversa espera. Toda outra ação que muda `responsavel_id` ou `aguardando_humano_desde` grava `estavaCom: null`.

**F3. `exemplo/dados.ts`**
- `IDS.convite = "cn-rodrigo"`.
- `criarEstadoInicial` ganha `convites: [{ id: IDS.convite, email: "rodrigo@empresa.exemplo", papel: "atendente", convidado_por: IDS.voce, enviado_em: <ontem, 17:20> }]`.

**F4. `comum/LinhaConversa.tsx`**
- `situacaoDe` aceita `opcoes.estavaCom?: string | null` (o nome). Na espera, com ele, o texto é "Estava com <nome>" e a descrição é "Aguardando alguém: estava com <nome>". A cor (falha ou não) continua pelo motivo, como o selo do avatar: `seloDaConversa` não muda.
- Quem passa o nome: a lista do Chat (`chat/Lista.tsx` → `chat/LinhaChat.tsx`) e a etapa como chat do Kanban (`kanban/EtapaChat.tsx`).
- Ficam como estão: a faixa da conversa no Chat (só aparece na falha, e o motivo dela continua verdadeiro) e o Dashboard (outra sessão; lá a conversa que voltou aparece com o motivo do banco).

**F5. `vistas/`**
- Saem o `VistaEquipe`, o export dele e os testes "Equipe (só leitura)" do `c5-vistas`.
- O teste de rotas do c5 que monta `VistaEquipe` passa a usar outra vista.

### Construção (`equipe/`, desta sessão)
```ts
// equipe/dados.ts (puro: só lê o estado)
export const MAX_NO_CARTAO = 5;
export interface ConversaNoCartao { conversaId: string; contatoId: string; nome: string; etapa: Etapa | undefined; ultimaEm: string | null }
export interface ItemDaFila { conversaId: string; contatoId: string; nome: string; motivo: string; esperaS: number; longa: boolean }
export interface CartaoMembro { tipo: "membro"; membro: Membro; souEu: boolean; nome: string; iniciais: string; conversas: ConversaNoCartao[]; travado: string | null }
export interface CartaoConvite { tipo: "convite"; convite: Convite }
export type Cartao = CartaoMembro | CartaoConvite;
export function filaDaEquipe(estado: EstadoExemplo, agora: Instante): ItemDaFila[];
export function cartoesDaEquipe(estado: EstadoExemplo): Cartao[];
export function erroDoConvite(estado: Pick<EstadoExemplo, "membros" | "eu" | "convites">, email: string): string | null;
export function conversasDoMembro(estado: EstadoExemplo, membroId: string): ConversaNoCartao[];
export function tempoNaFila(esperaS: number): string;          // "agora", "4 min", "1 h 05"
export function tempoNaFilaPorExtenso(esperaS: number): string; // "há 13 min"
export const TRAVA_UNICO_ADMIN: string; export const TRAVA_PROPRIO: string;
export type PedidoEquipe = { tipo: "admin" | "atendente" | "desativar" | "reativar" | "reenviar" | "cancelar"; id: string };
```
**`filaDaEquipe`**
- Pega as conversas com `estaAguardando`, a que espera há mais tempo primeiro.
- `motivo` é "Estava com <nome>" quando há `estavaCom`; senão, o `MOTIVO_CURTO` (sem motivo: "Aguardando alguém").
- `longa` = `esperaS >= ESPERA_LONGA_S`.
- O tempo do item sai de `tempoNaFila(esperaS)`: "agora" no 1º minuto e depois o `esperaCompacta` ("4 min", "1 h 05"). Para o leitor de tela, use `tempoNaFilaPorExtenso`.

**`cartoesDaEquipe`**
- A ordem dos cartões: você, depois os ativos por nome, os convites (só para o admin) na ordem em que foram feitos e, por último, os desativados.
- As conversas de cada cartão vêm pela `ultima_mensagem_em`, mais recente primeiro.
- `nome` é "Você" para quem olha. As iniciais são "VC" para quem olha e as 2 primeiras letras para quem tem um nome só ("MA").
- `travado` é o texto que explica os botões bloqueados (`null` = livres):
  - "Você é o único admin. A equipe precisa de pelo menos um: torne outra pessoa admin antes.", quando o cartão é seu e você é o único admin;
  - "Para mudar o seu papel ou desativar a sua conta, peça a outro admin.", quando o cartão é seu e há outro admin.

**`erroDoConvite`**: os erros do reducer, em texto.
- "Escreva o e-mail da pessoa."
- "Esse e-mail parece incompleto. Confira se tem @ e o domínio."
- "Esse é o seu e-mail."
- "<nome> já está na equipe."
- "<nome> já está na equipe, com a conta desativada. Para trazer de volta, use Reativar no cartão."
- "Já existe um convite para esse e-mail. Para mandar de novo, use Reenviar no cartão do convite."

**Componentes.** As props são o contrato; o corpo segue o protótipo B.
- `TelaEquipe()`: a área inteira, na rota. O h1 tem o id `idTituloArea("equipe")`, a frase da área fica embaixo e "Convidar pessoa" (só do admin) fica à direita.
- `FilaEquipe({ itens, destacados })`: o cartão "Precisam de você", com o contador navy. `destacados` são os ids das conversas que acabaram de voltar (realce de 2,6 s, como no protótipo). Cada item é um `Link` para o Chat.
  - Sem ninguém esperando: "Ninguém esperando. A Nina está dando conta de todas as conversas agora."
  - A bolinha é âmbar até 10 min e vermelha a partir daí.
- `CartaoPessoa({ cartao, podeGerenciar, aoPedir, destaque })`: `aoPedir(pedido: PedidoEquipe)`; `destaque` realça o cartão de um convite novo. O mesmo arquivo exporta `idDoBotao(pedido): string`, o id de cada botão, que a tela usa para devolver o foco.
  - Os botões travados levam `aria-describedby` para o texto de `travado`.
  - "Ver mais N" vira "Mostrar menos" quando aberto.
- `GavetaConvite({ aberta, aoFechar, aoEnviar })`: usa `comum/Gaveta`. `aoEnviar(email, papel) => string | null` devolve o erro, ou `null` se o convite foi.
  - Enter no e-mail envia.
  - Sem `<form>` nem botão de submit.
- `ConfirmarEquipe({ pedido, aoConfirmar, aoCancelar })`: o diálogo do protótipo para desativar (com a contagem e os 3 itens), tornar admin, tornar atendente e cancelar o convite. Lê o estado pelo `useExemplo()`; `pedido` nulo = fechado.
  - O foco entra no "Cancelar", o Esc fecha e o Tab fica preso no diálogo.
- **Links e textos:**
  - Cada conversa é um `Link` para `/app/chat?conversa=<id>`.
  - Os avisos, os títulos e os botões têm os textos do protótipo B.

## Tasks

| # | Tipo | Arquivos | Critério de aceite (sim/não) |
|---|---|---|---|
| F1–F3 | fundação | `exemplo/tipos.ts`, `reducer.ts`, `dados.ts`, `src/test/t0-exemplo-equipe.test.ts` | tsc sem erro; cada regra de F2 tem um teste; a suíte inteira passa |
| F4 | fundação | `comum/LinhaConversa.tsx`, `chat/LinhaChat.tsx`, teste em `t0-exemplo-equipe` | com `estavaCom`, a linha diz "Estava com Marina"; sem ele, igual a hoje |
| F5 | fundação (orquestradora) | `vistas/*`, `c5-vistas.test.tsx` | a suíte passa sem `VistaEquipe` |
| E0 | fundação da tela | `equipe/dados.ts`, `equipe/index.ts` | tsc sem erro, com os tipos do contrato |
| C1 | construção | `src/test/t6-equipe-dados.test.ts` | números do exemplo: fila com 4 (Thiago, Rafael, Ricardo, Juliana, nessa ordem); você com 2 e Marina com 3; o convite do rodrigo; o `travado` do único admin; os 6 erros do convite; o atendente sem convites |
| C2 | construção | `equipe/FilaEquipe.tsx`, `CartaoPessoa.tsx`, os `.module.css` deles, `t6-equipe-cartoes.test.tsx` | até 5 conversas e "Ver mais N"; os links para o Chat; botões travados com a explicação no `aria-describedby`; o convite com Reenviar e Cancelar convite; a fila vazia com o texto |
| C3 | construção | `equipe/GavetaConvite.tsx` e `.module.css`, `t6-equipe-convite.test.tsx` | e-mail e papel (rádio, Atendente por padrão); Enter envia; o erro aparece no campo; ao fechar, o foco volta para "Convidar pessoa" |
| C4 | construção | `equipe/ConfirmarEquipe.tsx`, `TelaEquipe.tsx` e os `.module.css`, `routes/app/equipe.tsx`, `t6-equipe-tela.test.tsx` | desativar a Marina mostra "As 3 conversas com Marina voltam…"; ao confirmar, a fila vai a 7 com "Estava com Marina" e o contador do Chat também; tornar a Marina admin libera os seus botões só com a explicação de "peça a outro admin"; o atendente fica sem botões, sem convites e com a nota |

## Execução
1. **Fundação.** Esta sessão escreve F1 a F4 e E0 numa worktree própria (`/tmp/wt-equipe`, sem branch), e 1 revisor lê o diff contra este contrato. F1 a F4 vão para a orquestradora como patch, junto com o pedido de F5. Fica na worktree para a pasta compartilhada não quebrar enquanto a orquestradora não aplica.
2. **Construção.** C1, C2 e C3 em paralelo, na mesma worktree, cada agente só nos seus arquivos. C4 vem depois, porque monta a tela com as peças de C2 e C3.
3. **Prints.** Prints do app em 1440 e 390 px, com o vite em 127.0.0.1:4179 dentro da worktree (precisa do OK do Davi), comparados com o protótipo.
4. **Revisão final.** 1 revisor de front com os prints (opus, xhigh), 1 corretor (high) e a checagem só do que foi corrigido (medium).
5. **Entrega.** Depois que a orquestradora aplicar a fundação, os arquivos da Equipe vão para `/work/fresh-start`. A orquestradora recebe a lista de caminhos, a mensagem e os testes, confere numa worktree e commita com a ordem do Davi.
