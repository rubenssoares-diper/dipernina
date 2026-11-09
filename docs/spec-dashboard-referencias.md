# Referências visuais do Davi (só para as versões A e C)

O Davi mandou 4 prints. Abra com a ferramenta Read e olhe com atenção:
- `/tmp/claude-1000/-work-fresh-start/8179f68a-d331-427b-840c-4af33979013e/scratchpad/dashboard/refs/10.png`
- `/tmp/claude-1000/-work-fresh-start/8179f68a-d331-427b-840c-4af33979013e/scratchpad/dashboard/refs/11.png`
- `/tmp/claude-1000/-work-fresh-start/8179f68a-d331-427b-840c-4af33979013e/scratchpad/dashboard/refs/12.png`
- `/tmp/claude-1000/-work-fresh-start/8179f68a-d331-427b-840c-4af33979013e/scratchpad/dashboard/refs/13.png`

Os 3 primeiros são exemplos do **tipo de design** que ele quer para a página. O 4º é o **exemplo do funil**. Eles inspiram; não são para copiar. A página continua no visual da plataforma (Subido, a casca, a Nina) e com o conteúdo da `docs/spec-dashboard.md`.

## O que levar de cada um

**10.png** (painel financeiro):
- uma fileira de cartões de número no topo, cada um com o rótulo pequeno, um ícone redondo no canto, o número grande e uma linha de variação ("↑ 12,5% vs mês anterior"), e um **mini gráfico dentro do cartão** (barras ou linha) ocupando a metade de baixo;
- uma barra de filtros em pílulas;
- um **painel escuro de contraste** com uma lista à esquerda (a linha selecionada em destaque) e os detalhes à direita, com subcartões.

Na Nina, isso vira os 4 números do período com mini gráficos e o cartão escuro "Precisa de você".

**11.png** (painel de saúde):
- cartões em **grade bento** de tamanhos diferentes;
- um **medidor em semicírculo segmentado**, com o número grande no meio;
- **barras listradas (hachuradas)**, com uma barra de destaque sólida na cor de acento e uma linha tracejada de meta com etiqueta;
- **pílulas de filtro** pretas e claras, e cartões pequenos de métrica com ícone;
- um cartão escuro ("Your Report") com botões redondos.

Use com moderação: listras para "o que falta", ou para "período anterior", e um medidor para a autonomia da Nina, se couber.

**12.png** (painel de produtividade):
- uma **saudação grande no herói** ("Hi, James! What are your plans for today?"), que é a ideia do herói da Nina;
- cartões com ilustração;
- **anéis de progresso** circulares com porcentagem;
- um cartão de destaque colorido no meio da grade;
- uma lista de tarefas com barras de progresso.

**13.png** (o funil):
- **números grandes por etapa** em colunas (o rótulo em cima, o número embaixo);
- embaixo, **barras em degraus** que diminuem da esquerda para a direita, com gradiente azul;
- **a queda entre as etapas** aparece como área **hachurada** (a diferença entre a barra anterior e a atual);
- uma **dica no hover** com "48,6k transações · conversão 89% · queda −11%";
- uma **linha de pergunta para a IA** embaixo ("What would you like to explore next?") com a pergunta digitada e um termo destacado.

Esse é o desenho-base do cartão do funil e do "Pergunte à Nina".

## O tom geral que os 3 primeiros têm em comum
- fundo claro, cartões brancos muito arredondados e sem borda, sombra quase invisível;
- **um** cartão escuro de contraste por tela;
- números grandes, com rótulos pequenos e cinza;
- mini gráficos simples dentro dos cartões, nunca gráficos complexos na dobra 1;
- uma cor de acento só (na Nina: o azul Subido; nada de roxo);
- ícones de linha dentro de círculos claros;
- espaço generoso entre os cartões.
