# Plano: ligar as telas da Nina ao banco (rascunho de 01/11/2026)

Etapa 1 do fluxo de feature (perguntas). A spec com contratos e tasks vem depois do "ok" do Davi nos blocos de perguntas abaixo. Fonte: um mapeamento de 9 áreas, com 19 agentes só de leitura, cada mapa conferido por um segundo agente. O detalhe bruto, com caminho:linha, fica no scratchpad da sessão 8db5341a (`mapa/`), que é temporário.

## Onde estamos

- **Já é real:** login, criar conta, sair e sessão (Supabase Auth). Todo o resto lê dados de exemplo em memória, em 3 fontes: o `ProvedorExemplo` (Chat, Kanban, Contatos, Configuração, Equipe e o "agora" do Dashboard), a loja do Contexto e o gerador do Dashboard.
- **O que o banco já cobre:**

  | | Fonte completa | Parcial | Nenhuma |
  |---|---|---|---|
  | O que as telas mostram (218 itens) | 118 (54%) | 65 (30%) | 36 (16%) |
  | O que as telas fazem (143 ações) | 76 (53%) | 28 (20%) | 39 (27%) |

- **Onde falta mais:**
  - Equipe: 7 de 9 ações sem caminho (convite, papel, desativar).
  - Configuração: 7 de 17 ações sem caminho (desconectar, testar, trocar o modelo, ritmo).
  - Dashboard: 12 números sem fonte e 14 parciais. A função `dashboard()` devolve 10 totais, e a tela aprovada mostra bem mais.
  - Contexto: anexos e o "restaurada de".
- **"Ligar é trocar só a fonte" não se sustenta.** As ações do exemplo respondem na hora e o estado traz tudo de uma vez. Com o banco, as telas passam a esperar a resposta, mostrar carregando e erro e paginar. 17 arquivos de teste montam o `ProvedorExemplo` e mudam junto.
- **`membro_atual()` não pode ser chamada pela tela** (o grant foi retirado). O "eu" e o papel vêm da própria linha em `membros`.
- **Hoje qualquer conta logada entra na plataforma.** Quem não é membro, ou foi desativado, vê as telas vazias em vez de um aviso.

## Peças comuns (feitas uma vez, antes das telas)

1. **Uma camada de dados só**, em React Query, no lugar das 3 fontes. As ações mantêm o formato do resultado, mas passam a ser assíncronas. O exemplo continua como provedor dos testes.
2. **Quem sou eu:** uma leitura de `membros` (id, nome, papel, ativo) ao entrar em `/app`, e uma tela única "sua conta não tem acesso", com Sair. Dela saem o papel (que hoje é sempre admin), o "Com você" e o nome do topo.
3. **Tempo real com um dono só:** um assinante na casca, que reconecta, relê o que estava aberto quando a janela volta ao foco e casa o envio da tela com o eco pelo id.
4. **Tradutor de erros comum** (as recusas do banco viram os textos que cada tela já tem) e os 3 estados iguais em todas as telas: carregando (Esqueleto), vazio (EstadoVazio) e erro com "Tentar de novo".
5. **Leituras compartilhadas, cada uma com uma regra só:**
   - "Precisam de você" contado no banco, sem paginação;
   - a conexão ativa e o que é "conectada";
   - o Contexto atual (nome da empresa e tom de voz);
   - as etapas, inclusive as arquivadas;
   - os links assinados das mídias;
   - a "Nina ativa agora".
6. **Abrir pelo endereço com id** (`?conversa=`, `?contato=`): um ajudante comum, que funciona com a leitura assíncrona e paginada.
7. **Envio pela tela:**
   - o id é gerado no navegador;
   - o status vai explícito como `na_fila`;
   - uma mensagem por vez, para manter a ordem;
   - o bucket é garantido pelo servidor antes do 1º upload.
8. **Tabela "ação → o que ela atualiza nas outras telas".** Exemplos: editar etapas muda o Chat, os Contatos, o Dashboard e a Nina; salvar o WhatsApp muda a casca e as caixas de escrever.

## Mudanças no banco: um pacote, por tema

Vão em poucos envios ao agente do Lovable, nesta ordem, e cada função é recriada uma vez só, já com as mudanças de todas as áreas:

1. valores novos de enum (auditoria);
2. tabelas e colunas;
3. funções e gatilhos;
4. tempo real.

| Tema | O quê | Para quê | Pergunta |
|---|---|---|---|
| Passagens | tabela `conversa_eventos` (passou, assumiu, devolveu, celular, desativado), gravada por `assumir_conversa`, `devolver_para_nina`, `nina_passar_para_humano`, `falhar_rodada` e pelo gatilho de mensagens | cartões na conversa, linha do tempo, "Estava com", Dashboard por motivo | 8 |
| Equipe | tabela `convites`; funções `desativar_membro` (devolve as conversas), `trocar_papel_membro` e `reativar_membro`; "ninguém mexe no próprio papel" | tela Equipe | 1, 4 |
| Acesso | regra que impede conta sem convite de virar membro depois do 1º admin | cadastro fechado | 1 |
| Configuração | policy de leitura da `configuracao` para membro; `worker_visto_em`; limites do ritmo | onboarding concluído para o atendente, Saúde do agendamento | 2, 10 |
| Onboarding | `concluir_onboarding()`; `pegar_rodadas` só depois do onboarding | fim do onboarding, a Nina não atende antes | 2 |
| Nina × humano | `nina_mover_etapa` com trava; `nina_atualizar_contato` só preenche campo vazio e grava fatos e próximo passo | regra da spec das telas | 3, 12 |
| Fila | gatilho de mensagens: o lead que escreve em conversa sem responsável entra na fila | ninguém fica sem aviso | 4 |
| Mensagens | `responde_a_id` (citação), `reacao`, `midia_duracao_s`; `reenviar_mensagem`; prévia que se refaz quando a resposta é cancelada | Chat, Kanban, Contatos | 5, 8 |
| Contatos | `resumo_nina_em`, `anotacoes_nina` (fatos e próximo passo); lista paginada com busca sem acento e os 5 contadores | tela Contatos | 12 |
| Custo | custo por conversa incluindo a transcrição (a transcrição passa a gravar a conversa) | Chat, Kanban, Contatos, Dashboard | — |
| Dashboard | funções de período, funil por etapa, custo detalhado e problemas; `rodadas.foi_para_equipe` | os números da tela aprovada | 9 |
| Contexto | `restaurada_de`; `contexto_salvar` com trava contra perder a mudança de outro admin | tela Contexto | 11 |
| Kanban | `reordenar_etapas` (tudo de uma vez); "visto em" por pessoa (Kanban e tour, numa coluna só); motivo do movimento da Nina | Kanban | 13, 15 |
| Tempo real | etapas, histórico de etapa, rodadas e membros. `conexoes` e `ia_chaves` entram só depois de testar que os segredos não vão no aviso | telas ao vivo | — |

## Funções de servidor novas

- **Contatos:** apagar contato (só admin; apaga as mídias do bucket primeiro, depois a linha, e grava a auditoria).
- **Mensagens:**
  - garantir o bucket antes do 1º upload;
  - pedir uma passada de envio (pergunta 7);
  - "lido" no WhatsApp (pergunta 6).
- **Equipe:**
  - convidar, reenviar, cancelar e aceitar convite;
  - a rota de criar a senha, que entra em "Depois do remix" por causa da Redirect URL;
  - copiar o link do convite (pergunta 1).
- **Configuração:**
  - desconectar e conferir a conexão guardada;
  - consertar um campo só (Meta);
  - revalidar a chave, listar modelos e trocar o modelo sem colar a chave;
  - remover a chave de áudio;
  - salvar o ritmo com auditoria.

## O que a mensageria muda (sessão do banco)

- `salvarConexao` devolve o rótulo, e `salvarChaveIA` mantém o `workspace_id` quando o campo não vem.
- O worker grava `worker_visto_em`.
- A ferramenta `mover_etapa` passa a receber um motivo, e a `atualizar_contato` passa a receber fatos e próximo passo.
- A transcrição passa a gravar a conversa, para o custo.
- Citação (e reação, se entrar) no envio e na entrada dos 4 gateways. Vídeo e figurinha no envio, se o vídeo ficar no anexo.
- `listarModelos` e os validadores conferem se a pessoa é membro (hoje só exigem sessão).

## Ondas

1. **Decisões:** os blocos de perguntas abaixo, depois a spec com contratos e tasks.
2. **Fundação da ligação:** as peças comuns 1 a 8 em código, mais o SQL do pacote do banco, testado e revisado. O pacote vai ao agente do Lovable com o seu OK, e depois a `main` é puxada com o `types.ts` novo.
3. **Telas em paralelo**, um agente por área: Chat e as peças comuns, Kanban, Contatos, Dashboard, Configuração, Contexto, Equipe e onboarding. A mensageria fica com esta sessão. As leituras que já existem podem ligar antes do pacote do banco.
4. **Revisão final por área**, publicar (com OK), teste com dados de teste e o teste ponta a ponta da mensageria com um número real.

**Coordenação:**
- A Equipe (opção B) e o Login estão sendo escritos agora e mexem nos arquivos do exemplo (`tipos`, `reducer`, `dados`, `ProvedorExemplo`). A fundação da ligação toca esses mesmos arquivos, então começa depois que os dois entrarem na `main`.
- O Contexto entrou na `main` (3deb8ff) durante esta análise.

## Premissas (técnicas)

- Leituras pelo cliente do navegador, sob as regras de acesso por linha (RLS). O servidor entra só onde precisa de segredo ou da chave de serviço.
- Paginação no banco onde a lista pode passar de 1.000 linhas: conversas, contatos, histórico do Contexto.
- As regras calculadas (ativa agora, esfriando, aguardando) ficam no `regras.ts`. O banco só conta e pagina.
- O fechamento do cadastro é feito pelo app, e não pelo "Disable sign-up" do painel: a configuração de login vai no remix, e a cópia precisa do cadastro para o 1º admin.
- Os itens novos de remix (Redirect URL do convite) entram em "Depois do remix" no mesmo commit.

## Perguntas

### Bloco 1: acesso e fila (mudam o pacote do banco)

**Respondido em 01/11/2026: "ok" às 4 recomendações.** Valem as recomendações abaixo; as alternativas ficam descartadas.

1. **Quem entra na plataforma?** Recomendo: depois da 1ª conta (o admin), só entra quem foi convidado. Quem se cadastrar sozinho, ou foi desativado, faz login, mas vê só "Sua conta não tem acesso. Peça um convite ao admin", com Sair. O convite também tem "Copiar link", porque o envio de e-mail pelo Lovable Cloud ainda não foi confirmado. Alternativa: cadastro aberto, como hoje; a pessoa entra e vê as telas vazias.
2. **Quem faz o onboarding, e quando a Nina começa a atender?** Recomendo: só o admin faz, e o "concluído" vale para a empresa. O atendente vai direto para a plataforma (com o aviso "o admin ainda está configurando a Nina", se for o caso). A Nina só responde depois do onboarding concluído, e as mensagens que chegarem antes ficam guardadas. Alternativa: a Nina responde assim que o WhatsApp é conectado (hoje); sem Contexto nem chave, ela erra e passa tudo para a equipe.
3. **A Nina e o que uma pessoa fez.** Recomendo:
   - ela nunca tira o lead de Ganho nem de Perdido;
   - numa etapa aberta escolhida por uma pessoa, ela só volta a mover depois que alguém devolver a conversa para ela;
   - ela pode mandar para Perdido, como hoje;
   - no contato, só preenche campo vazio.

   Alternativa: travar para sempre depois de qualquer movimento humano. É mais simples, mas o "Desfazer" de um movimento da Nina trava o lead.
4. **O que põe a conversa em "Precisam de você".** Recomendo dois acréscimos:
   - (a) o lead que escreve numa conversa atendida pelo celular, sem responsável, entra na fila. Hoje só soma uma não lida, e ninguém é avisado;
   - (b) desativar alguém devolve todas as conversas dessa pessoa, inclusive as de leads em Ganho e Perdido.

   Alternativa: (a) como está; (b) só as de etapas abertas.

### Bloco 2: conversa (Chat, Kanban e Contatos)

**Respondido em 02/11/2026: "ok" às 4 recomendações.** Na 1ª versão ligada, o Reagir, o Vídeo no anexo e o "Manter aqui" ficam escondidos, e a Citação é de verdade. As premissas aceitas: a mensagem da equipe sai uma por vez, a mídia abre por link temporário e a citação do lead também é gravada.

5. **O que a tela promete e o WhatsApp ainda não faz.** Recomendo, na 1ª versão ligada:
   - esconder o Reagir, o Vídeo no anexo e o "Manter aqui" do Kanban. A Nina real move na hora, e fica o "Desfazer" de 10 s;
   - fazer a Citação de verdade: o lead vê a mensagem citada.

   A reação e o vídeo voltam numa 2ª rodada. Alternativa: tudo de verdade já, o que soma colunas e envio de reação e vídeo nos 4 gateways e atrasa a ligação.
6. **Marcar como lida.** Recomendo a regra do Chat nas 3 telas: a conversa só vira lida quando a pessoa abre ou mexe nela (a que abriu sozinha não conta), e é nesse momento que o lead vê o azul no WhatsApp. Alternativa: abrir é ler em todas as telas, mas quem só passa pelo Kanban zera o aviso da equipe toda.
7. **A mensagem mandada pela tela sai na hora?** Recomendo que sim: depois de gravar, a tela pede ao servidor uma passada de envio, e a mensagem sai em poucos segundos. Alternativa: esperar a próxima passada do worker, até uns 15 s com o relógio "na fila".
8. **"Tentar de novo" e os cartões de passagem.** Recomendo:
   - "Tentar de novo" só nas mensagens da equipe, e nunca quando o erro indica que a mensagem pode ter chegado. A da Nina que falhou mostra só "Não enviada";
   - os cartões "A Nina passou", "Você assumiu", "Devolveu" e "Respondida pelo celular" ficam, gravados daqui em diante. As conversas antigas aparecem sem eles.

   Alternativa: reenviar qualquer mensagem, com o banco conferindo que a conversa ainda está com a Nina; ou tirar os cartões.

### Bloco 3: números e configurações

**Respondido em 02/11/2026: "ok" às 4 recomendações**, com o limite de 2.000 letras por campo do Contexto. As premissas aceitas:
- o período anterior do Dashboard é lido como estava na mesma idade;
- o custo não aparece para quem não é admin;
- o histórico do Contexto mostra as 30 versões mais recentes, com "Ver mais antigas".

9. **Dashboard: definições.** Recomendo:
   - (a) "passados para a equipe" são as passagens que aconteceram no período, separando "a Nina decidiu" de "parou por falha";
   - (b) um problema junta as falhas seguidas do mesmo motivo, com o início, a duração e as conversas afetadas;
   - (c) "enviadas" conta só o que saiu de fato;
   - (d) o custo da IA no onboarding entra no total, com linha própria.

   Alternativa: (a) só os leads da coorte, como a função de hoje; (b) cada falha é um problema.
10. **Configuração.** Recomendo:
    - (a) a Escuta mostra "Ativa, usando a chave do cérebro" quando não há chave só de áudio, porque é o que o servidor já faz;
    - (b) "Conferir tudo" e "Testar a chave de novo" usam a conferência grátis;
    - (c) a Saúde avisa "A Nina não responde há X min: o agendamento parou" quando o worker passar 3 min sem rodar;
    - (d) o Ritmo continua dizendo "24 horas", mas o verde depende da Saúde.

    Alternativa: (b) uma resposta de verdade da IA, que custa centavos por teste; (c) sem aviso.
11. **Contexto.** Recomendo:
    - (a) esconder os anexos e links por campo na v1, porque o banco não guarda e a Nina não lê;
    - (b) dois admins ao mesmo tempo: as mudanças em campos diferentes se juntam, e no mesmo campo o segundo vê "O Contexto mudou enquanto você editava";
    - (c) versões numeradas 1, 2, 3, sem buracos;
    - (d) um limite por campo, com contador. O número é seu; sugiro 2.000 letras.

    Alternativa: construir os anexos agora (bucket, leitura de PDF e página, o que a Nina aprendeu); é uma feature à parte.
12. **Contatos e apagar.** Recomendo:
    - (a) a tabela em páginas de 50;
    - (b) ao apagar, a auditoria guarda quem apagou, quando e o nome do contato (sem telefone nem conversa), e o custo de IA dele continua no total;
    - (c) o diálogo avisa "Se ele escrever de novo, volta como lead novo";
    - (d) os fatos e o próximo passo da Nina são só para ler na v1.

    Alternativa: (b) sem o nome; (c) bloquear o número, o que pede tabela nova e mudança na entrada de mensagens.

### Bloco 4: Kanban, onboarding e equipe

**Respondido em 02/11/2026: "ok" às 3 recomendações.** As premissas aceitas:
- o "visto" do Kanban e o do tour ficam num lugar só da conta;
- o motivo do movimento vai com o histórico de etapas;
- quem entra pelo convite vai direto para a plataforma, sem onboarding.

13. **Kanban.** Recomendo:
    - (a) "Desde que você saiu" conta a partir do último "Marcar como visto" ou da última abertura do Kanban, guardado por pessoa, e vale no celular e no computador;
    - (b) a Nina escreve um motivo curto quando move, e ele aparece ali;
    - (c) Ganho e Perdido mostram os últimos 30 dias, com o total ao lado;
    - (d) a busca continua olhando o texto das mensagens, feita no servidor.

    Alternativa: (a) por aparelho; (b) sem motivo, só o resumo do lead.
14. **Onboarding.** Recomendo:
    - (a) tirar o conector do Lovable;
    - (b) na Meta, o endereço e o token aparecem depois do "Conectar", no quadro de sucesso, com Copiar;
    - (c) se o onboarding for feito na prévia, avisar que, depois de publicar, é preciso salvar a conexão de novo;
    - (d) quem sai no meio recomeça do que já foi gravado.

    Alternativa: (d) recomeçar do zero.
15. **Tour, convite e desativação.** Recomendo:
    - o tour aparece uma vez por pessoa, lembrado na conta;
    - o link do convite vence, e o Reenviar manda outro;
    - a mensagem que a pessoa desativada já mandou, e que ainda estava saindo, vai para o lead.

    Alternativa: o tour por aba, como hoje; cancelar a mensagem pendente da pessoa desativada.
