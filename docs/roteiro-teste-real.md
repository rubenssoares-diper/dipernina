# Roteiro do teste real da mensageria

Decisão 6 das lacunas da mensageria (`docs/spec-lacunas-mensageria.md`, seção 1, 02/11/2026): o teste real começa pelos gateways do primeiro cliente, com número de teste, seguindo este roteiro. Ele descreve o app com esta entrega publicada (as lacunas da mensageria inteiras). A única parte que depende de um passo a mais é a seção 6: ela só vale depois que o gatilho da mensagem da Nina que não sai estiver no banco.

**Quem faz o quê:**
- O Davi testa com dois celulares de teste: o **número da empresa** (o que a Nina usa) e o **número do lead** (quem manda as mensagens). Nada de número de cliente.
- A sessão principal confere no banco, rodando os SELECT deste roteiro pelo `query_database`. Só leitura, um SELECT por vez.
- Dado de teste leva marca clara: toda mensagem de texto do lead começa com `[TESTE]`. Depois do teste, o contato de teste é apagado pela tela do app (Contatos), nunca por SQL.

**Palavras deste roteiro:**
- **Gateway:** o serviço que liga o app ao WhatsApp (Meta, Z-API, Evolution ou Zernio).
- **Webhook:** o endereço do app que o gateway chama quando chega uma mensagem.
- **Cérebro:** a chave de IA que escreve as respostas da Nina (cartão Cérebro, na Configuração).
- **Escuta:** a chave de IA só para transformar áudio em texto (cartão Escuta de áudio).
- **Chave da voz:** a chave da ElevenLabs (cartão Voz). Ela faz a Nina falar e, sem outra chave que transcreva, também escuta.
- **Rodada:** uma vez em que a Nina lê as mensagens novas e responde.
- **Tarefa agendada (Job):** a rotina do Lovable que chama o app a cada 1 min para a Nina trabalhar.
- **Gatilho:** uma regra do banco que roda sozinha quando um dado muda. Aqui, o `mensagens_envio_falhou`: quando uma mensagem da Nina falha de vez, ele passa a conversa para a equipe.

## 0. Ordem dos gateways

**[a definir pelo Davi: gateways do 1º cliente]**

O repositório não diz quais são os gateways do primeiro cliente. Até o Davi definir, a ordem é:
1. Meta
2. Z-API
3. Evolution
4. Zernio

Quando o Davi definir, os gateways do primeiro cliente vão para o topo da lista. Se os outros também passam pelo teste real é decisão dele.

## 1. Antes de começar (vale para os 4 gateways)

**O que precisa estar pronto:**
1. O código desta entrega publicado no site (botão Publicar do Lovable, com OK do Davi). Sem publicar, o site roda o código antigo, e a Nina não pede para escrever, não sabe a hora e o Desconectar não desliga o webhook.
2. A tarefa agendada do worker rodando a cada 1 min. Sem ela, a Nina recebe mas não responde (`CLAUDE.md`, "Deste projeto"). Confira com o SELECT 1.
3. O onboarding concluído. Antes disso, a Nina não pega nenhuma rodada. Confira com o SELECT 1.
4. O Contexto preenchido, com o horário de atendimento no campo Horário (o P5 usa).
5. Um único WhatsApp ativo por vez. O app só aceita uma conexão ativa.
6. **A conexão salva pelo domínio publicado, nunca pela prévia.** O endereço do webhook é montado a partir do endereço da tela onde a conexão foi salva, e o gateway não alcança a prévia do Lovable. Se a tela mostrar "Você conectou pela prévia. Depois de publicar o site, salve esta conexão de novo, para o WhatsApp mandar as mensagens para o endereço publicado.", abra o site publicado e salve a conexão de novo.
7. Para a seção 6: o gatilho `mensagens_envio_falhou` mandado ao agente do Lovable (com OK do Davi), sempre depois de publicar. Confira com o SELECT 14. Sem ele, pule a seção 6.

**O endereço do webhook** tem este formato:
`https://<domínio publicado>/api/public/whatsapp/<gateway>/<id da conexão>`
- Na Z-API e na Evolution, ele termina com `?t=<código>`. O código é gerado pelo app e confere quem chama.
- Na Meta, o Davi cola o endereço e o token de verificação no painel do app da Meta.
- Na Z-API, na Evolution e na Zernio, o app configura o webhook sozinho ao salvar. Se não conseguir, a tela mostra "A <provedora> não aceitou o endereço do webhook sozinha. Cole o endereço abaixo no painel da <provedora>." e o endereço para colar à mão.

**Números nos exemplos:** os SELECT usam `5511900000000` como número do lead e `00000000-0000-0000-0000-000000000000` como id da conversa. A sessão principal troca esses valores pelos do teste do dia só no comando que roda. O número de teste real nunca é gravado neste arquivo nem no repositório.

## 2. Os SELECT de conferência

Regras de todos eles:
- só leitura, uma instrução por bloco, sem ponto e vírgula;
- não leem `vault.*`, nem `auth.users`, nem as colunas cifradas (`ia_chaves.chave_cifrada`, `conexoes.segredos`, exceto o teste "está vazio" do SELECT 11);
- o filtro é sempre o dado de teste: a conversa de teste ou a conexão de teste.

**SELECT 1. O worker, o onboarding e a voz.** `worker_visto_em` deve ter menos de 2 min.
```sql
select onboarding_concluido_em, worker_visto_em, now() - worker_visto_em as desde_o_worker, voz_resposta, voz_id is not null as tem_voz, voz_erro from public.configuracao
```

**SELECT 2. A conexão.**
```sql
select id, gateway, status, ativa, oficial, ultimo_erro, criado_em, atualizado_em from public.conexoes order by atualizado_em desc limit 3
```

**SELECT 3. Os webhooks que chegaram nos últimos 15 min.** Não lê o conteúdo (`payload`), só o tipo e o resultado.
```sql
select id, gateway, tipo, recebido_em, processado_em, erro, tentativas from public.eventos_webhook where conexao_id = (select id from public.conexoes order by atualizado_em desc limit 1) and recebido_em > now() - interval '15 minutes' order by recebido_em desc limit 20
```

**SELECT 4. Achar a conversa de teste pelo número do lead.**
```sql
select cv.id as conversa_id, cv.modo, cv.motivo_humano, cv.criado_em from public.conversas cv where cv.contato_id in (select ci.contato_id from public.contato_identificadores ci where ci.tipo = 'telefone' and ci.valor = '5511900000000')
```
Se não voltar nada (por exemplo, um gateway que identifica o lead por outro código), use a conversa da entrada mais recente da conexão de teste, mandando uma mensagem `[TESTE]` logo antes:
```sql
select m.conversa_id, m.criado_em, m.tipo from public.mensagens m where m.direcao = 'entrada' and m.conexao_id = (select id from public.conexoes order by atualizado_em desc limit 1) order by m.criado_em desc limit 3
```

**SELECT 5. A conversa.** Troque o id pelo do SELECT 4.
```sql
select modo, motivo_humano, aguardando_humano_desde, responder_apos, responsavel_id is not null as tem_responsavel, devolvida_em, nao_lidas from public.conversas where id = '00000000-0000-0000-0000-000000000000'
```

**SELECT 6. As mensagens da conversa** (as 20 mais novas).
```sql
select m.criado_em, m.direcao, m.origem, m.tipo, left(m.texto, 40) as texto_inicio, m.status, m.erro, m.tentativas, m.reenvios, m.midia_status, m.midia_tamanho, m.midia_tentativas, m.midia_mime, m.transcricao is not null as tem_transcricao, m.responde_a_id, m.id_externo is not null as tem_id_externo, m.rodada_id from public.mensagens m where m.conversa_id = '00000000-0000-0000-0000-000000000000' order by m.criado_em desc limit 20
```

**SELECT 7. As rodadas da Nina na conversa.**
```sql
select r.iniciada_em, r.terminada_em, r.status, r.motivo, r.provedor, r.modelo, r.passos, r.tentativa, r.foi_para_equipe, jsonb_array_length(r.ferramentas) as n_ferramentas, r.ferramentas -> 0 ->> 'ferramenta' as primeira_ferramenta from public.rodadas r where r.conversa_id = '00000000-0000-0000-0000-000000000000' order by r.iniciada_em desc limit 5
```

**SELECT 8. As passagens da conversa** (passou, assumiu, devolveu, celular).
```sql
select e.criado_em, e.tipo, e.de, e.motivo, e.por_envio, e.membro_id is not null as tem_membro from public.conversa_eventos e where e.conversa_id = '00000000-0000-0000-0000-000000000000' order by e.criado_em desc limit 10
```

**SELECT 9. As chamadas de IA da conversa** (resposta, transcrição e fala), com o custo.
```sql
select c.criado_em, c.tipo, c.provedor, c.modelo, c.tokens_entrada, c.tokens_saida, c.segundos_audio, c.caracteres, c.custo_usd, c.custo_origem from public.ia_chamadas c where c.conversa_id = '00000000-0000-0000-0000-000000000000' or c.rodada_id in (select r.id from public.rodadas r where r.conversa_id = '00000000-0000-0000-0000-000000000000') order by c.criado_em desc limit 20
```

**SELECT 10. As chaves de IA cadastradas**, sem a chave nem os últimos dígitos.
```sql
select finalidade, provedor, modelo, status, ultimo_erro, validada_em from public.ia_chaves order by finalidade
```

**SELECT 11. O Desconectar.** Os segredos só aparecem como "está vazio: sim ou não".
```sql
select id, gateway, ativa, status, segredos = '{}'::jsonb as segredos_apagados, atualizado_em from public.conexoes order by atualizado_em desc limit 1
```
```sql
select ce.criado_em, ce.status_de, ce.status_para, ce.ativa_de, ce.ativa_para, ce.ultimo_erro from public.conexao_eventos ce where ce.conexao_id = (select id from public.conexoes order by atualizado_em desc limit 1) order by ce.criado_em desc limit 5
```
A auditoria guarda o que aconteceu com o webhook no provedor: `desligado` (o app desligou), `no_painel` (Meta e Z-API: tirar no painel) ou `nao_desligado` (tentou e falhou).
```sql
select a.criado_em, a.acao, a.ator_membro_id is not null as tem_ator, a.detalhe ->> 'gateway' as gateway, a.detalhe ->> 'webhook' as webhook from public.auditoria a where a.acao = 'conexao_desativada' and a.alvo = (select id::text from public.conexoes order by atualizado_em desc limit 1) order by a.criado_em desc limit 3
```

**SELECT 12. Os nomes dos campos de um webhook** (só os nomes, sem os valores). Usado nos pontos a confirmar. Troque `0` pelo `id` do SELECT 3.
```sql
select jsonb_object_keys(payload -> 'message') as campo from public.eventos_webhook where id = 0
```
A Zernio pode trazer a citação fora do primeiro nível de `message`: no `metadata` do topo do corpo ou dentro de um objeto (`message.replyTo`, `message.context`, `message.metadata`). Por isso há mais três variantes, cada uma sozinha, também só com os nomes. O topo do corpo:
```sql
select jsonb_object_keys(payload) as campo from public.eventos_webhook where id = 0
```
O `metadata` do topo:
```sql
select jsonb_object_keys(payload -> 'metadata') as campo from public.eventos_webhook where id = 0
```
Para descer num objeto, troque `replyTo` pelo campo que apareceu no resultado anterior (por exemplo `context` ou `metadata`):
```sql
select jsonb_object_keys(payload -> 'message' -> 'replyTo') as campo from public.eventos_webhook where id = 0
```
O `jsonb_object_keys` dá erro quando o valor não é um objeto (é texto, número ou lista). Nesse caso, veja só o tipo, sem o valor:
```sql
select jsonb_typeof(payload -> 'message' -> 'replyTo') as tipo from public.eventos_webhook where id = 0
```

**SELECT 13. O tamanho de cada campo do Contexto atual**, em letras sem contar os espaços (o mesmo jeito de contar do aviso de Contexto fraco). Não lê o texto.
```sql
select cv.id, cv.criado_em, char_length(regexp_replace(cv.empresa_oferta, '\s', '', 'g')) as empresa_oferta, char_length(regexp_replace(cv.cliente_ideal, '\s', '', 'g')) as cliente_ideal, char_length(regexp_replace(cv.preco, '\s', '', 'g')) as preco, char_length(regexp_replace(cv.diferenciais, '\s', '', 'g')) as diferenciais, char_length(regexp_replace(cv.tom_voz, '\s', '', 'g')) as tom_voz, char_length(regexp_replace(cv.quando_passar_humano, '\s', '', 'g')) as quando_passar_humano, char_length(regexp_replace(cv.objecoes, '\s', '', 'g')) as objecoes, char_length(regexp_replace(cv.horario, '\s', '', 'g')) as horario from public.contexto_versoes cv order by cv.id desc limit 1
```

**SELECT 14. O gatilho da mensagem da Nina que não sai já está no banco?** Lê só o catálogo. Sem linha = ainda não foi aplicado.
```sql
select t.tgname, t.tgenabled from pg_catalog.pg_trigger t where t.tgname = 'mensagens_envio_falhou'
```

## 3. Telas sem WhatsApp (uma vez, antes dos gateways)

Só olhando: nada aqui muda o Contexto nem as chaves.

| # | O que fazer | O que ver na tela | Conferir no banco |
|---|---|---|---|
| T1 | Contexto fraco: abra o Contexto e depois a Configuração. | Se algum dos 8 campos estiver vazio ou com menos de 20 letras (sem contar espaços), o cabeçalho do Contexto mostra "A Nina sabe pouco sobre: Preço, Diferenciais" (com os campos fracos, na ordem da tela), e a Saúde, no alto da Configuração, mostra o mesmo aviso com ponto final e o link "Completar o Contexto" (para quem administra; a atendente lê "Avise quem administra a conta: só essa pessoa muda o Contexto."). O aviso não bloqueia nada: a Nina continua atendendo. Com todos os campos bons, nenhum aviso aparece. | SELECT 13: os campos com menos de 20 são exatamente os do aviso. |
| T2 | Aviso do áudio com a Anthropic: veja o cartão Cérebro na Configuração. | Com o Cérebro Anthropic e sem nada que transcreva (sem Escuta e sem a chave da voz), o cartão mostra "Com a Anthropic, a Nina não entende áudio. Adicione uma chave de Escuta (OpenAI ou Groq) ou a da voz (ElevenLabs)." Com a Escuta ou com a chave da voz, o aviso some. Com o Cérebro OpenAI ou OpenRouter, não aparece. Se o onboarding for refeito, a etapa do Cérebro mostra o mesmo aviso ao escolher a Anthropic, até a chave da voz ser salva na etapa seguinte. | SELECT 10: `resposta` com `anthropic` e nenhuma linha de `transcricao` nem de `voz` ativa. |

O T2 com o aviso aparecendo coincide com o preparo do P3 (abaixo): confira os dois juntos.

## 4. Os passos (iguais nos 4 gateways)

Faça na ordem, com a seção 6 entre o P10 e o P11. Antes do passo 1, confira os SELECT 1, 2 e 10. Depois do passo 1, ache a conversa com o SELECT 4 e use o id dela nos outros.

| # | O que fazer | O que ver na tela | Conferir no banco |
|---|---|---|---|
| P1 | Receber texto: o lead manda `[TESTE] Oi, quero saber o preço`. | A conversa aparece no Chat com a mensagem. Em poucos segundos, a Nina responde no celular do lead. | SELECT 3: evento com `processado_em` preenchido e `erro` vazio. SELECT 6: a entrada com `origem = lead`, depois a resposta com `origem = nina` e `status` enviada, entregue ou lida. SELECT 7: rodada `concluida`. |
| P2 | Receber áudio **com** quem transcreva (a Escuta, o Cérebro OpenAI ou OpenRouter, ou a chave da voz): o lead manda um áudio curto. | Na bolha, o player e o "Transcrição da Nina". A Nina responde ao que foi dito. | SELECT 6: o áudio com `midia_status = copiada` e `tem_transcricao = true`. SELECT 9: uma linha `tipo = transcricao`. |
| P3 | Receber áudio **sem** ninguém que transcreva. (0) Antes: Cérebro **Anthropic**, sem Escuta ("Remover a chave de áudio", no cartão Escuta de áudio) e sem a chave da voz ("Remover a chave de voz", no cartão Voz), conferido no SELECT 10. É a 1ª combinação da seção 5. (a) O lead manda só um áudio. (b) Depois que a resposta do (a) chegar no celular do lead, e sem escrever nada, o lead manda só um áudio de novo. (c) Devolva a conversa para a Nina (abaixo) e o lead manda um áudio e, logo em seguida, o texto `[TESTE] e este áudio?`. Depois do P3, ponha de volta a Escuta e a chave da voz. | (a) A bolha do áudio fica só com o player, sem transcrição. A Nina responde, em texto: "Não consigo ouvir áudio por aqui. Pode me escrever a sua mensagem?". A conversa continua com a Nina. (b) A Nina não responde. A conversa vai para "Precisam de você" com "Áudio sem transcrição", as bolhas de áudio mostram "A Nina não conseguiu transcrever este áudio" e, na conversa aberta, a faixa "Áudio sem transcrição: a Nina parou. Ao responder, você assume.". (c) Ao clicar em "Devolver à Nina", abre "Devolver para a Nina mesmo assim?" com "A Nina não conseguiu transcrever o último áudio. Se ele for importante, vale responder antes de devolver.": clique em "Devolver mesmo assim". Depois das duas mensagens, a Nina responde o texto, e pode pedir para escrever o que estava no áudio. | (a) SELECT 6: o áudio com `midia_status = copiada` e `tem_transcricao = false`, e a saída da Nina com `tipo = texto` e o texto começando por "Não consigo ouvir". SELECT 7: rodada `concluida` e `primeira_ferramenta = pedir_texto`. SELECT 9: nenhuma linha nova (o pedido não chama a IA, e sem chave não há transcrição). (b) SELECT 7: rodada `falhou`, `motivo = audio_sem_transcricao` e `foi_para_equipe = true`. SELECT 5: `modo = humano`, `motivo_humano = audio_sem_transcricao` e `aguardando_humano_desde` preenchido. SELECT 8: `passou` com `motivo = audio_sem_transcricao`. (c) SELECT 8: `devolveu`. SELECT 6: o áudio e o texto com o mesmo `rodada_id`. SELECT 7: rodada `concluida`, sem `pedir_texto`. SELECT 9: uma linha `tipo = resposta`. |
| P4 | Imagem e documento: o lead manda uma foto com legenda e um PDF pequeno. | A foto e o documento aparecem na bolha. Enquanto baixa: "Baixando a foto do WhatsApp…" e "Baixando o arquivo do WhatsApp…". | SELECT 6: as duas com `midia_status = copiada` e `midia_tamanho` preenchido. |
| P5 | Data, hora e horário: (a) confira o texto das respostas de P1 a P4; (b) o lead manda `[TESTE] que dia é hoje e que horas são?`; (c) se der, o lead manda `[TESTE] tem alguém aí?` fora do horário que está no campo Horário do Contexto (por exemplo, à noite). | (a) A Nina responde no tom do Contexto. (b) Ela diz o dia e a hora de Brasília. (c) Fora do horário, ela responde normalmente, diz quando a equipe volta e não promete atendimento de uma pessoa naquela hora. Se não der para mandar fora do horário, anote "pulado: dentro do horário". | SELECT 7: `provedor` e `modelo` iguais aos do Cérebro (SELECT 10). SELECT 9: linha `tipo = resposta` com custo. A data e a hora vão no pedido à IA e não ficam gravadas: o que se confere é a resposta. |
| P6 | Resposta pela tela: no Chat, escreva `[TESTE] resposta da equipe` e envie. | A bolha da equipe sai com os vistos. A conversa fica com você e a Nina para de responder nela. | SELECT 6: `origem = humano_tela`, `status` enviada ou melhor. SELECT 5: `modo = humano`, `tem_responsavel = true`. SELECT 8: `assumiu` com `por_envio = true`. Depois, clique em "Devolver à Nina" e confira `devolveu` no SELECT 8 e `modo = nina` no SELECT 5. |
| P7 | Resposta pelo celular da empresa: com a conversa de volta na Nina, responda o lead direto no WhatsApp do número da empresa. | A mensagem aparece no Chat como enviada pelo celular. A Nina para de responder nessa conversa. | SELECT 6: `origem = humano_celular`. SELECT 5: `modo = humano` e `motivo_humano = humano_celular`. SELECT 8: `celular` com `de = nina`. Depois, devolva para a Nina. |
| P8 | Citação: (a) o lead responde citando uma mensagem da Nina; (b) pela tela, use "Responder" numa mensagem do lead e envie. | (a) No Chat, a bolha mostra a citação. (b) No celular do lead, a resposta chega citando a mensagem dele. | (a) SELECT 6: a entrada com `responde_a_id` preenchido. (b) SELECT 6: a saída com `responde_a_id` preenchido e `status` enviada ou melhor. Se o gateway recusar a citação, o app manda de novo sem ela: a mensagem chega sem a citação, mas chega. O envio do (b) pela tela passa a conversa para você: depois, devolva para a Nina. |
| P9 | Mídia grande: o lead manda um documento de uns 30 MB (acima do limite dos 4 gateways, veja a seção 7). | "Não deu para baixar o arquivo do WhatsApp." A Nina não trava a conversa por isso. | SELECT 6: o documento com `midia_status = falhou`, `erro = midia_grande_demais` e `midia_tentativas = 1` (o app desiste na hora, sem as 3 tentativas). |
| P10 | "Tentar de novo": provoque uma falha numa mensagem da equipe (veja abaixo), depois desfaça a causa e clique em "Tentar de novo". | Embaixo da bolha: "Não enviada" e o botão "Tentar de novo". Depois do clique, a bolha volta para a fila e sai. A mensagem da Nina que falha mostra só "Não enviada", sem o botão. | Antes: SELECT 6 com `status = falhou`, `erro` com o código. Depois: `reenvios = 1` e `status` enviada ou melhor. O lead recebe a mensagem uma vez só. |
| P11 | Desconectar: na Configuração, "Desconectar" e confirme. Depois, o lead manda `[TESTE] depois de desconectar`. | O diálogo "Desconectar o WhatsApp?" e, depois de confirmar, o aviso "WhatsApp desconectado. A Nina parou de atender.". Na Meta e na Z-API, o diálogo e o aviso terminam com "Tire também o webhook no painel da Meta." (ou "da Z-API."). Na Evolution e na Zernio, o app desliga o webhook sozinho; se não conseguir, o aviso é "O WhatsApp foi desconectado, mas não deu para desligar o webhook no provedor. Tire no painel da Evolution." (ou "da Zernio."). A mensagem do lead não aparece no Chat. | SELECT 11: `ativa = false`, `status = desconectada`, `segredos_apagados = true`, um evento em `conexao_eventos` e a auditoria `conexao_desativada` com `webhook = desligado` (Evolution e Zernio) ou `no_painel` (Meta e Z-API). SELECT 3: nenhum evento novo depois do Desconectar. |

**Como provocar a falha do P10 (a confirmar em cada gateway):**
- **Invalide só uma credencial exclusiva do teste.** Várias delas valem para a conta inteira, e invalidar uma dessas derruba o envio de todos os outros números e instâncias da conta até alguém atualizar cada integração:
  - Meta: só um token de System User criado só para o teste. O token pode servir a outros números da mesma conta comercial (WABA).
  - Z-API: só numa conta sem outras instâncias. O token de segurança (Client-Token) é da conta e vai em todo pedido.
  - Evolution: só o token da instância de teste, e só se a conexão foi salva com ele. Nunca a chave global do servidor, que vale para todas as instâncias.
  - Zernio: só uma API key nova, criada só para o teste. A API key é da conta.
  - Sem uma credencial exclusiva, pule o passo e anote "pulado: credencial compartilhada".
- Mande a mensagem pela tela logo depois de invalidar a credencial no painel do provedor (o app continua com a antiga, que deixa de valer). O pedido volta com recusa (4xx), que é definitiva, e a mensagem fica `falhou` com "Tentar de novo".
- Para desfazer: salve a conexão de novo no app com a credencial nova ("Trocar de WhatsApp", no cartão do WhatsApp). O "Tentar de novo" manda pela conexão ativa, mesmo que seja outra.
- Erros que indicam que a mensagem pode ter chegado (tempo esgotado, falha de rede, sem resposta do envio, 5xx, ou já com id do gateway) não mostram o botão. É de propósito, para não duplicar no lead.
- O `erro` de uma recusa tem o formato `meta_<status>_<código da Meta>` (Meta), `http_<status>` (Z-API), `http:<status>` (Evolution) ou `zernio_http_<status>` (Zernio). Qual status cada provedor devolve está em "a confirmar". Anote o `erro` do SELECT 6.

**A seção 6 entra entre o P10 e o P11:** ela precisa da conexão ativa e do webhook chegando, e o P11 desliga os dois.

**Depois do P11:** na Meta e na Z-API, o provedor continua chamando o webhook e o app responde 404 sem gravar nada: tire o webhook no painel do provedor, como o aviso pede. Na Evolution e na Zernio, confira no painel que o webhook ficou desligado. Para voltar a testar, salve a conexão de novo pelo domínio publicado: o app religa o webhook nos três gateways que configuram sozinhos.

## 5. Por provedor de IA

Rode as combinações num gateway só (o primeiro da lista). Troque as chaves pela Configuração (cartões Cérebro, Escuta de áudio e Voz) e confira com o SELECT 10. Em cada combinação, rode só os passos da coluna "Passos": o P2 precisa de alguém que transcreva, e o P3 só acontece quando ninguém transcreve.

Quem transcreve o áudio, nesta ordem: a Escuta; senão, o Cérebro, se for OpenAI ou OpenRouter (a Anthropic não transcreve); senão, a chave da voz (ElevenLabs). Por isso, para cair no P3, além de tirar a Escuta é preciso tirar a chave da voz: no cartão Voz, "Remover a chave de voz". A voz escolhida e o modo ficam guardados; para voltar, cole a chave de novo.

| Combinação | Passos | O que esperar | Conferir |
|---|---|---|---|
| Cérebro **Anthropic**, sem Escuta e sem a chave da voz | P1, P3 e T2 | Texto: responde. Áudio: ninguém transcreve, então vale o P3. O cartão Cérebro mostra o aviso do T2. | SELECT 7: `provedor = anthropic`. SELECT 9: nenhuma `transcricao`. |
| Cérebro **Anthropic** + só a chave da voz (sem Escuta) | P1 e P2 | Responde texto e áudio: a chave da voz transcreve. O cartão Escuta mostra "Ativa, usando a chave da voz". Sem o aviso do T2. | SELECT 9: `transcricao` com `elevenlabs` e `segundos_audio` preenchido. |
| Cérebro **Anthropic** + Escuta **OpenAI** | P1 e P2 | Responde texto e áudio. A Escuta vem antes da chave da voz. | SELECT 9: `resposta` com `anthropic` e `transcricao` com `openai`. |
| Cérebro **Anthropic** + Escuta **Groq** | P1 e P2 | Responde texto e áudio. | SELECT 9: `transcricao` com `groq` e `segundos_audio` preenchido. |
| Cérebro **OpenAI**, sem Escuta | P1 e P2 | Responde texto e áudio: a chave do Cérebro também transcreve, com ou sem a chave da voz (a do Cérebro vem antes). O cartão Escuta mostra "Ativa, usando a chave do cérebro". | SELECT 9: `resposta` e `transcricao`, as duas com `openai`. |
| Cérebro **OpenAI** + Escuta **Groq** | P1 e P2 | A Escuta própria vem primeiro: transcreve pela Groq. | SELECT 9: `transcricao` com `groq`. |

- A Groq só pode ser Escuta, nunca Cérebro (o banco recusa).
- Uma chave inválida ou sem crédito: a rodada falha, a conversa vai para "Precisam de você" com "Chave de IA inválida" ou "Sem crédito de IA". Não precisa provocar: anote se aparecer.

**Voz (ElevenLabs).** Com a chave da voz, a Nina responde por áudio e, sem outra chave que transcreva, também escuta (a linha "só a chave da voz" da tabela acima). Quando ela responde em áudio depende do modo do cartão Voz, em "Responder em áudio": "Quando o lead manda áudio" (o padrão), "Sempre" ou "Nunca". Sem uma voz escolhida, ela responde em texto. O pedido para escrever do P3 sai sempre em texto, em qualquer modo.

Antes: a chave da voz salva e uma voz escolhida no cartão Voz ("Escolher a voz"), conferidas com o SELECT 1 (`tem_voz = true`) e o SELECT 10.

| # | O que fazer | O que ver na tela | Conferir no banco |
|---|---|---|---|
| V1 | Modo "Quando o lead manda áudio". O lead manda uma nota de voz curta. | A Nina responde com uma nota de voz, sem legenda. Link, e-mail ou chave PIX vêm em texto logo depois. No Chat, a bolha de áudio da Nina mostra "O que a Nina falou". | SELECT 6: a saída com `origem = nina`, `tipo = audio`, `midia_status = copiada` e `tem_transcricao = true` (o texto falado). SELECT 9: uma linha `tipo = fala`, `provedor = elevenlabs` e `caracteres` preenchido. SELECT 1: `voz_resposta = quando_audio` e `voz_erro` vazio. |
| V2 | No mesmo modo, o lead manda `[TESTE] e por escrito?`. | A Nina responde em texto. | SELECT 9: nenhuma `fala` nova. |
| V3 | Se der tempo: modo "Sempre" e o lead manda texto; depois "Nunca" e o lead manda áudio. | "Sempre": responde em áudio, mesmo ao texto. "Nunca": responde em texto, mesmo ao áudio (o áudio continua transcrito). | SELECT 1: `voz_resposta` igual ao modo. SELECT 9: `fala` só no "Sempre". |

Se a fala der erro, faltar crédito ou faltar tempo, a resposta sai em texto na hora e a conversa continua com a Nina. Não precisa provocar: anote se aparecer. Volte o modo para "Quando o lead manda áudio" no fim.

## 6. A bolha da Nina que falha de vez (decisão 2)

**Só vale com o gatilho `mensagens_envio_falhou` no banco** (SELECT 14 com uma linha). Ele vai ao agente do Lovable depois de publicar as telas que conhecem o motivo "Mensagem não entregue", com OK do Davi. Sem ele, a bolha da Nina que falha mostra "Não enviada", e a conversa continua com a Nina: pule a seção e anote "pulado: sem o gatilho".

**Quando:** entre o P10 e o P11, com a conexão ativa e o webhook chegando. Se já fez o P11, salve a conexão de novo pelo domínio publicado e confira no painel do provedor que o webhook voltou antes de começar.

**Como provocar, com número de teste:**
1. Invalide a credencial no painel do provedor, como no P10: só uma credencial exclusiva do teste, nunca uma que vale para a conta inteira (veja "Como provocar a falha do P10"). Sem uma assim, pule a seção e anote "pulado: credencial compartilhada".
2. Com a conversa na Nina, o lead manda `[TESTE] falha da Nina`.
3. O webhook continua chegando (a entrada é conferida por outro segredo), e a Nina escreve a resposta. O envio volta recusado (4xx, definitivo) e a bolha fica `falhou`.
4. Desfaça: salve a conexão de novo com a credencial nova.

Que código cada provedor devolve, e se a recusa é mesmo definitiva, está em "a confirmar". Se o erro for passageiro, a bolha só vira `falhou` depois de 3 tentativas, alguns minutos depois.

**O que esperar:**
- No Chat, a conversa vai para "Precisam de você" com "Mensagem não entregue". Na conversa aberta, a faixa "Mensagem não entregue: a Nina parou. Ao responder, você assume." e a linha da passagem com "Mensagem não entregue".
- A Nina para nessa conversa até alguém assumir ou devolver. Se ela tinha outras bolhas na fila nessa conversa, elas ficam "Envio cancelado".
- A bolha mostra "Não enviada", sem "Tentar de novo". A da Nina não é reenviada.
- Ao devolver, o diálogo "Devolver para a Nina mesmo assim?" diz "A mensagem da Nina pode não ter chegado ao lead. Confira no WhatsApp antes de devolver. Se o problema for a conexão do WhatsApp, a Nina volta a falhar até alguém resolver na Configuração.".

**Conferir:**
- SELECT 6: a bolha `origem = nina`, `status = falhou` e o `erro`.
- SELECT 5: `modo = humano`, `motivo_humano = envio_falhou`, `aguardando_humano_desde` preenchido e `responder_apos` vazio.
- SELECT 7: a rodada dessa bolha com `foi_para_equipe = true`.
- SELECT 8: um `passou` com `motivo = envio_falhou`.
- Contraprova: repita com a conversa já com a equipe (depois do P6). A bolha que falha é da equipe, e nada muda na conversa.

## 7. Por gateway

Cada gateway roda os passos P1 a P11 da seção 4. Aqui fica só o que muda.

### 7.1 Meta (API oficial)
**Antes:**
- Conexão salva pelo domínio publicado, com o token, o App Secret e o id do número.
- No painel do app da Meta: a Callback URL e o Verify token que o app mostra, e o campo `messages` assinado. O app da Meta precisa estar em modo Live (em modo de desenvolvimento, alguns webhooks não saem).
- O app confere a assinatura de cada webhook com o App Secret. Assinatura errada = 401, e nada é gravado.
- Janela de 24 h: pela tela só dá para responder um lead que escreveu nas últimas 24 h. Mande o P1 antes do P6.

**Diferenças nos passos:**
- P7 (celular da empresa): só funciona com o número no modo Coexistência (o mesmo número no app WhatsApp Business e na API). Sem isso, a Meta não avisa o que foi mandado pelo celular: pule o passo e anote "sem Coexistência".
- P8: a Meta manda e recebe a citação pelo campo `context`. Conferido na doc oficial.
- P9: o limite da Meta no app é **20 MB**. A Meta informa o tamanho antes de baixar, e o app desiste sem baixar.
- Edição e exclusão feitas pelo lead: ficam como estão, o app ignora (decisão das lacunas). Se testar, o esperado é nada mudar no Chat.
- P11: o app não tem como desligar o webhook da Meta. O diálogo e o aviso lembram de tirar no painel: depois de desconectar, tire a Callback URL no painel da Meta.

### 7.2 Z-API
**Antes:**
- Conexão salva pelo domínio publicado. A instância precisa estar conectada ao celular da empresa. Se não estiver, o app mostra o QR code (veja os pontos a confirmar).
- Ao salvar, o app grava o nosso endereço em 6 webhooks da Z-API (ao receber, ao receber com as enviadas por mim, status, ao enviar, desconectado e conectado) e liga o "notificar as enviadas por mim". No painel da Z-API, confira que todos apontam para o endereço com `?t=`.

**Diferenças nos passos:**
- P7: chega pelo "notificar as enviadas por mim".
- P8: a citação chega no campo `referenceMessageId`.
- P9: o limite é **25 MB**. A Z-API não manda o tamanho no webhook: o app só descobre ao baixar e desiste ali.
- P10: uma forma de provocar é trocar o token de segurança (Client-Token) no painel da Z-API (a confirmar). **Só numa conta da Z-API sem outras instâncias:** o Client-Token vale para a conta inteira, e trocá-lo faz todas as outras instâncias receberem recusa em todo envio. Sem uma conta assim, pule o P10 e a seção 6 e anote "pulado: credencial compartilhada".
- P11: não há API documentada para desligar o webhook da Z-API. O diálogo e o aviso lembram de tirar no painel: depois de desconectar, tire os webhooks no painel. Veja o ponto a confirmar sobre o valor vazio.

### 7.3 Evolution
**Antes:**
- Conexão salva pelo domínio publicado, com o endereço do servidor Evolution, a chave e o nome da instância. A instância precisa estar conectada (ou o app mostra o QR code).
- Ao salvar, o app chama o `webhook/set` com 6 eventos: mensagem nova, atualização, envio, conexão, edição e exclusão. No painel da Evolution, confira o webhook ligado com o endereço com `?t=`.

**Diferenças nos passos:**
- P8: a citação chega no `contextInfo.stanzaId` e sai no `quoted.key.id`. Veja o ponto a confirmar.
- P9: o limite é **25 MB**. A Evolution manda o tamanho no webhook (`fileLength`), então o app desiste antes de baixar.
- Edição e exclusão pelo lead: a Evolution avisa e o app marca a mensagem como editada ou apagada. Teste se der tempo: o lead edita e depois apaga uma mensagem `[TESTE]`. O Chat mostra "editada" ao lado da hora e, depois, "O lead apagou esta mensagem".
- P11: o app desliga o webhook sozinho (`webhook/set` com `enabled: false`), sem desparear o número. No painel da Evolution, confira o webhook desligado. Se o webhook da instância já apontava para outro endereço, o app não mexe nele.

### 7.4 Zernio
**Antes:**
- Conexão salva pelo domínio publicado, com a chave da API e a conta do WhatsApp.
- Ao salvar, o app cria ou atualiza um webhook chamado "Nina " seguido dos 8 primeiros caracteres do id da conexão, e desliga as sobras antigas dele. No painel da Zernio, confira um só webhook "Nina" ativo.
- O app confere a assinatura (`X-Zernio-Signature`) de cada webhook. Assinatura errada = 401.
- A Zernio é oficial (por cima da Meta): vale a janela de 24 h, como na Meta.

**Diferenças nos passos:**
- P7 (celular da empresa): só com o número no modo Coexistência, como na Meta. A resposta pelo app do celular só volta como evento `message.sent` com `source = whatsapp_business_app` nesse modo. Sem ela, pule o passo e anote "sem Coexistência".
- P8: a citação sai no `replyTo` (conferido na doc). Na chegada, a doc não diz o campo: veja o ponto a confirmar.
- P9: o limite é **25 MB**. A Zernio manda o tamanho no webhook, então o app desiste antes de baixar.
- P10: cada "Tentar de novo" leva uma chave de controle nova para a Zernio (`<id>:r1`, `<id>:r2`...), então ela manda de verdade em vez de tratar como repetição. As tentativas automáticas continuam com a mesma chave. Confira `reenvios = 1` e que o lead recebeu.
- O "lido" da Zernio fica como está (fora deste plano).
- P11: o app desliga sozinho (`isActive: false`) os webhooks "Nina" desta conexão. No painel da Zernio, confira o webhook "Nina" desativado.

## 8. Pontos a confirmar

| Ponto | Passo que confirma | O que anotar |
|---|---|---|
| **Z-API: o valor vazio desliga o webhook?** | No painel da Z-API, desligue o "notificar as enviadas por mim" e apague o endereço de recebimento: o do "Ao receber" e também o que a Z-API usa com o "notificar" ligado (o `update-webhook-received-delivery`), se o painel mostrar os dois em campos separados. Salve. Apagar só o "Ao receber" não basta: com o "notificar" ligado, a Z-API usa o outro endereço, e o do "Ao receber" fica salvo sem uso. Deixe os outros (status, conectado). O lead manda `[TESTE] webhook vazio`. Rode o SELECT 3. Depois, salve a conexão de novo no app para voltar (o app grava os endereços e religa o "notificar"). | Qual campo do painel corresponde a qual webhook (pelo nome que o painel mostra). Se o painel aceitou os campos vazios. Se chegou evento novo (sim ou não). Se os outros webhooks (status, conectado) continuaram chegando. O painel é só uma aproximação: a resposta definitiva é a API aceitar `PUT update-webhook-received` (e o `-delivery`) com `value` vazio. Com "não chegou", o Desconectar pode passar a mandar o valor vazio pela API numa entrega futura. |
| **Evolution: a citação** | P8 (a) e (b). Depois, pela tela, responda citando com uma foto e com um áudio. | (a) Se `responde_a_id` veio preenchido. (b) Se a citação apareceu no celular do lead, no texto, na foto e no áudio. Se alguma saiu sem a citação, anote qual: o app manda de novo sem citar quando a Evolution recusa. |
| **Zernio: o campo da citação na chegada** | P8 (a). Rode o SELECT 6. Se `responde_a_id` vier vazio, pegue o `id` do evento no SELECT 3 e rode o SELECT 12 e as variantes dele (o topo do corpo, o `metadata` e os objetos dentro de `message`). | Se `responde_a_id` veio preenchido. Se não veio, os nomes dos campos do SELECT 12 e das variantes (só os nomes, sem valores), o caminho até cada um (por exemplo `message.replyTo.<nome>` ou `metadata.context.<nome>`) e qual deles parece trazer a mensagem citada. |
| **Z-API: o QR code** | Com a instância desconectada do celular, conecte a Z-API pelo app (onboarding ou o conserto do cartão do WhatsApp na Configuração). | Se o QR apareceu. Se ele muda a cada 20 s. Se, ao ler, a tela seguiu sozinha para "Conectado". Se o celular pediu chave de acesso (passkey): o app não consegue concluir nesse caso. O app não grava qual dos dois endereços da Z-API trouxe o QR (`/qr-code` ou `/qr-code/image`): isso fica a confirmar, mas o QR aparecendo já basta para seguir. |
| **O código da recusa no P10 e na seção 6** | P10 e seção 6, em cada gateway. | O `erro` do SELECT 6. Se a bolha mostrou "Tentar de novo" (equipe). Quanto tempo levou até `falhou`. |

## 9. Folha de anotação

Uma linha por gateway e passo: **ok**, **falhou** (com o que se viu e o SELECT) ou **pulado** (com o motivo).

| Gateway | P1 | P2 | P3 | P4 | P5 | P6 | P7 | P8 | P9 | P10 | Seção 6 | P11 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Meta | | | | | | | | | | | | |
| Z-API | | | | | | | | | | | | |
| Evolution | | | | | | | | | | | | |
| Zernio | | | | | | | | | | | | |

| Telas e provedores de IA (uma vez) | Resultado |
|---|---|
| T1 Contexto fraco | |
| T2 Aviso do áudio com a Anthropic | |
| Anthropic sem Escuta e sem voz (P1, P3) | |
| Anthropic + só a chave da voz (P1, P2) | |
| Anthropic + Escuta OpenAI (P1, P2) | |
| Anthropic + Escuta Groq (P1, P2) | |
| OpenAI sem Escuta (P1, P2) | |
| OpenAI + Escuta Groq (P1, P2) | |
| V1, V2, V3 | |

No fim: apagar o contato de teste pela tela (Contatos), tirar os webhooks de teste nos painéis e conferir com o SELECT 4 que a conversa sumiu.

## 10. De onde vem cada passo

O que este roteiro afirma sobre o app, com o arquivo e a linha (código desta entrega, de 02/11/2026: a `main` em `7c477f7`, já com a entrega da voz, mais as lacunas da mensageria). Se o arquivo mudar depois, procure pelo trecho citado. O que não dá para saber pelo código ficou em "a confirmar", na seção 8.

**Antes de começar**
- Uma conexão ativa por vez: `drizzle/migrations/0000_nina_estrutura_inicial.sql:122-123` (índice `conexoes_uma_ativa`).
- A Nina só pega rodada com o onboarding concluído: `drizzle/migrations/0006_nina_ligacao_conversa.sql:595-598`.
- O endereço do webhook e o `?t=`: `src/features/mensageria/configuracao.server.ts:158-166` e `:309`.
- A prévia que o gateway não alcança: `src/features/mensageria/configuracao.server.ts:149-156` e `:311`. O texto: `src/features/plataforma/configuracao/textos.ts:150-151`.
- O aviso do webhook que não configurou: `src/features/mensageria/configuracao.server.ts:313-327` e `src/features/plataforma/configuracao/textos.ts:152-153`.
- A rota do webhook (GET e POST): `src/routes/api/public/whatsapp/$gateway/$conexao.ts:10-17`.
- Respostas do webhook (404, 401, 400, 200, 500): `src/features/mensageria/nucleo/webhook.server.ts:3-5`, `:171-184`, `:204`, `:210` e `:244-258`.
- Os segredos de cada gateway: `src/features/mensageria/nucleo/tipos.ts:56-61`.
- O gatilho `mensagens_envio_falhou` vai depois de publicar: `docs/spec-lacunas-mensageria.md`, seção 2.1 (o terceiro envio ao agente do Lovable) e seção 4, item 8 da primeira lista. Ele ainda não está em `drizzle/migrations/` (`0017_nina_lacunas_funcoes.sql:5-6`).

**Telas sem WhatsApp**
- T1, a regra do campo fraco (vazio ou menos de 20 letras, sem contar espaços, na ordem da tela): `src/features/plataforma/contexto/regras.ts:221` e `:226-249`. Os rótulos dos 8 campos: `src/features/plataforma/contexto/tipos.ts:43-63`. O aviso no Contexto: `src/features/plataforma/contexto/TelaContexto.tsx:217` e `:630`. Na Saúde, com o link e o texto da atendente: `src/features/plataforma/configuracao/Saude.tsx:119-127` e `:425-446`. As colunas do SELECT 13: `drizzle/migrations/0000_nina_estrutura_inicial.sql:195-209`; a versão atual é a de maior `id`, como no `pegar_rodadas` (`drizzle/migrations/0006_nina_ligacao_conversa.sql:600`).
- T2, o texto e a regra do aviso: `src/features/plataforma/configuracao/leitura.ts:159-172`. No cartão Cérebro: `src/features/plataforma/configuracao/CartaoCerebro.tsx:101`. Na etapa do onboarding (some com a chave da voz): `src/features/onboarding/cerebro/EtapaCerebro.tsx:532` e `:556-561`.

**Passos comuns**
- P1, o caminho do evento até o banco: `src/features/mensageria/nucleo/webhook.server.ts:213-258` e `:75-111`.
- P2, a ordem da chave de transcrição (a Escuta; senão o Cérebro OpenAI ou OpenRouter, porque a Anthropic não transcreve; senão a chave da voz, ElevenLabs): `src/features/mensageria/ia/transcrever.server.ts:3-4` e `:121-158`. O custo em `ia_chamadas`: `src/features/mensageria/ia/transcrever.server.ts:9-10` e `:398`. Sem chave, nenhuma chamada: `:374-375`.
- P2 e P3, os textos da bolha ("Transcrição da Nina", "A Nina não conseguiu transcrever este áudio"): `src/features/plataforma/comum/Bolha.tsx:911-936`. O segundo só aparece com a conversa parada por `audio_sem_transcricao`: `src/features/plataforma/chat/Conversa.tsx:732-734`.
- P3, só áudio sem transcrição: o resumo em `src/features/mensageria/ia/responder.server.ts:22-26`; o texto do pedido em `:171-172`; o que conta como "só áudio" (texto vazio junto também conta; foto, documento ou texto com conteúdo não) em `:180-191`; quando o pedido vale e o que é insistir (áudio depois da bolha do pedido, sem texto do lead no meio e sem devolução depois do pedido) em `:193-261`; o ramo da rodada (pede, vai para a equipe ou conclui sem bolha nova quando o áudio chegou antes do pedido) em `:649-677`. O que faz o `falhar_rodada`: `drizzle/migrations/0006_nina_ligacao_conversa.sql:515-564`. O marcador do áudio no histórico: `src/features/mensageria/ia/historico.server.ts:127`. A regra que manda responder o texto: `src/features/mensageria/ia/instrucoes.ts:63-64`.
- P3 e seção 6, o "Devolver à Nina": `src/features/plataforma/chat/Bastao.tsx:132`. O diálogo de devolver com falha e os textos de cada motivo: `src/features/plataforma/chat/Conversa.tsx:149-158`, `:532-541` e `:951-963`. A faixa da conversa parada por falha: `src/features/plataforma/chat/Conversa.tsx:606-611`. Os motivos curtos e longos e os que contam como falha: `src/features/plataforma/comum/LinhaConversa.tsx:66-99`. O filtro "Precisam de você": `src/features/plataforma/chat/Lista.tsx:68`.
- P4 e P9, as frases da mídia ("Baixando...", "Não deu para baixar...", com "o arquivo" para documento): `src/features/plataforma/comum/Bolha.tsx:788-815`.
- P5, a data e a hora de Brasília no pedido à IA: `src/features/mensageria/ia/instrucoes.ts:231-254` e `:97-99`, e `src/features/mensageria/ia/responder.server.ts:722-723`. Fora do horário: `src/features/mensageria/ia/instrucoes.ts:61-62`.
- P6 e P7, a passagem para a equipe pela tela e pelo celular (modo, responsável, evento `assumiu` ou `celular`, o motivo e o cancelamento das bolhas da Nina na fila): `drizzle/migrations/0006_nina_ligacao_conversa.sql:93-135`.
- P7, a mensagem do celular entra como `humano_celular`: `drizzle/migrations/0006_nina_ligacao_conversa.sql:398-512`.
- P8, a citação que chega vira `responde_a_id`: `src/features/mensageria/nucleo/webhook.server.ts:55-67` e `drizzle/migrations/0006_nina_ligacao_conversa.sql:304` e `:349` (do lead) e `:410` e `:484` (do celular). A que sai, e o 2º envio sem citar: `src/features/mensageria/nucleo/ciclo.server.ts:531-576`.
- P9, a desistência na hora: o tamanho do webhook acima de 25 MB em `src/features/mensageria/nucleo/ciclo.server.ts:87` e `:468-471`, e o erro definitivo do download em `:520-527` e `:447-458`. O `desistir_midia` (sem gastar outra tentativa, com o `erro` na entrada): `drizzle/migrations/0017_nina_lacunas_funcoes.sql:340-374`. A tentativa contada ao pegar a mídia: `drizzle/migrations/0002_nina_funcoes_fila_dashboard.sql:1043`.
- P10, quem pode tentar de novo (só a da equipe pela tela, e nunca quando pode ter chegado): `src/features/plataforma/comum/Bolha.tsx:248-267` e `drizzle/migrations/0017_nina_lacunas_funcoes.sql:76-87`. O texto "Não enviada" e o botão "Tentar de novo": `src/features/plataforma/comum/Bolha.tsx:602-640`. O reenvio pela conexão ativa e o `reenvios + 1`: `drizzle/migrations/0017_nina_lacunas_funcoes.sql:89-112`. A coluna `reenvios`: `drizzle/migrations/0017_nina_lacunas_funcoes.sql:45-52`.
- P10, a recusa 4xx é definitiva, e o formato do `erro`: Meta `src/features/mensageria/gateways/meta/api.ts:30-41`; Z-API `src/features/mensageria/gateways/zapi/api.ts:34-37`; Evolution `src/features/mensageria/gateways/evolution/api.ts:18-21` e `:66`; Zernio `src/features/mensageria/gateways/zernio/index.ts:46-77`.
- P10, a mensagem fica "enviando" (sem botão) quando pode ter chegado: `src/features/mensageria/nucleo/ciclo.server.ts:20-22` e `:645-666`.
- P11, o Desconectar desliga o webhook antes de desativar, como melhor esforço, e devolve o aviso: `src/features/mensageria/configuracao/acoes.server.ts:99-103` e `:246-324` (a auditoria com `gateway` e `webhook` em `:316-321`). O lembrete e os avisos na tela: `src/features/plataforma/configuracao/TelaConfiguracao.tsx:57-65`, `:538-542` e `:916-922`. Quem desliga: `src/features/mensageria/nucleo/tipos.ts:170-176`. A desativação: `src/features/mensageria/configuracao/banco.server.ts:61-69`. Os segredos apagados pelo gatilho: `drizzle/migrations/0000_nina_estrutura_inicial.sql:835-852`. Sem segredos, o webhook responde 404 sem gravar: `src/features/mensageria/nucleo/webhook.server.ts:182-184`.

**Provedores**
- A Groq só como Escuta: `drizzle/migrations/0000_nina_estrutura_inicial.sql:83`.
- Os modelos e endereços de transcrição (OpenAI, OpenRouter, Groq e ElevenLabs): `src/features/mensageria/ia/transcrever.server.ts:67-78`. A chave da voz transcreve só sem outra que transcreva: `docs/spec-voz-uso.md`, D5.
- O cartão Escuta mostrando que usa a chave do Cérebro ou a da voz: `src/features/plataforma/configuracao/CartaoEscuta.tsx:26-52`. "Escuta de áudio" e "Remover a chave de áudio": `:77` e `:202`.
- O cartão Voz: o texto "a Nina responde por áudio e, sem outra chave que transcreva, também escuta" em `src/features/plataforma/configuracao/CartaoVoz.tsx:137-138`; "Responder em áudio" em `:177`, com as 3 opções em `src/features/plataforma/configuracao/textos.ts:23-27`; "Remover a chave de voz" e "Escolher a voz" em `src/features/plataforma/configuracao/CartaoVoz.tsx:222` e `:233`. Quando a Nina fala (o modo, a voz escolhida e a chave em uso): `src/features/mensageria/ia/fala.ts:40-54`. Link, e-mail e PIX em texto e o erro da fala virando texto: `docs/spec-voz-uso.md`, D2 e D6, e `src/features/mensageria/ia/responder.server.ts:574-593`. A linha `tipo = fala` em `ia_chamadas`: `src/features/mensageria/ia/falar.server.ts:156`. "O que a Nina falou" na bolha: `src/features/plataforma/comum/Bolha.tsx:921`. O áudio da Nina sai como nota de voz, sem legenda: `docs/spec-lacunas-mensageria.md`, seção 1, "Cuidado no envio". O pedido para escrever sempre em texto: `src/features/mensageria/ia/responder.server.ts:24` e `:672`.
- As colunas da voz (`voz_resposta`, `voz_id`, `voz_erro`, `caracteres`): `drizzle/migrations/0014_nina_voz_uso_colunas_funcoes.sql:10-14` e `:30-32`. O tipo `fala`: `drizzle/migrations/0013_nina_voz_uso_enums.sql:3`.

**Seção 6 (a bolha da Nina)**
- Sem o gatilho, a bolha da Nina que falha não tem "Tentar de novo": `src/features/plataforma/comum/Bolha.tsx:253-262`.
- O que o gatilho faz (conversa para a equipe com `envio_falhou`, `foi_para_equipe`, o evento `passou` e as outras bolhas da Nina na fila canceladas; nada com a conversa fora da Nina): `docs/spec-lacunas-mensageria.md`, seção 2.1 (o terceiro envio ao agente do Lovable).
- Os textos "Mensagem não entregue" e "a mensagem da Nina não foi entregue", e a falha que conta como falha (selo vermelho): `src/features/plataforma/comum/LinhaConversa.tsx:75`, `:88` e `:92-99`. O texto do diálogo de devolver: `src/features/plataforma/chat/Conversa.tsx:156-157`. O motivo no banco: `drizzle/migrations/0016_nina_lacunas_enums.sql:6`.
- O lido e o "digitando" não impedem a resposta quando falham: `src/features/mensageria/ia/responder.server.ts:264-296`.
- A entrada continua chegando com a credencial de envio inválida: a conferência do webhook usa outro segredo (Meta: App Secret, `src/features/mensageria/gateways/meta/index.ts:105-111`; Z-API e Evolution: o `?t=`, `src/features/mensageria/gateways/zapi/index.ts:155-159` e `src/features/mensageria/gateways/evolution/index.ts:54-66`; Zernio: `webhookSecret`, `src/features/mensageria/gateways/zernio/index.ts:233-247`). Na Evolution e na Z-API, se a credencial trocada também for usada para receber, isso fica a confirmar.

**Gateways**
- Meta: sem `configurarWebhook` nem `desligarWebhook` (o painel faz): `src/features/mensageria/gateways/meta/index.ts:2-3`. Assinatura com o App Secret e o desafio do Verify token: `src/features/mensageria/gateways/meta/index.ts:105-115`. Citação pelo `context`: `src/features/mensageria/gateways/meta/index.ts:65-73` e `src/features/mensageria/gateways/meta/traduzir.ts:127-147`. O eco do celular só no `smb_message_echoes` (Coexistência): `src/features/mensageria/gateways/meta/traduzir.ts:276` e `docs/pesquisa-gateways-whatsapp.md:91` e `:136`. Limite de 20 MB lido antes de baixar: `src/features/mensageria/gateways/meta/index.ts:22` e `:133-136`. Edição e exclusão ignoradas: `src/features/mensageria/gateways/meta/traduzir.ts:95-114` e `:174`. Modo Live e o campo `messages`: `docs/pesquisa-gateways-whatsapp.md:74`.
- Z-API: os 6 endereços e o "notificar as enviadas por mim" gravados ao salvar: `src/features/mensageria/gateways/zapi/index.ts:238-253`. O `?t=` conferido: `src/features/mensageria/gateways/zapi/index.ts:155-159`. Citação no `referenceMessageId`: `src/features/mensageria/gateways/zapi/traduzir.ts:194-197`. Limite de 25 MB, conferido no download: `src/features/mensageria/gateways/zapi/index.ts:68` e `:102-112`. Sem tamanho no webhook: só os tradutores da Evolution (`src/features/mensageria/gateways/evolution/traduzir.ts:182-183`) e da Zernio (`src/features/mensageria/gateways/zernio/traduzir.ts:224-225`) leem o tamanho. Sem API para desligar o webhook: `docs/spec-lacunas-mensageria.md`, seção 1, "Z-API". O QR e os dois endereços: `src/features/servidor/qr-conexao.ts:5-8`, `:174-187` e `:218`; a renovação a cada 20 s e o passkey: `docs/spec-qr-whatsapp.md:8` e `src/features/servidor/qr-conexao.ts:6-7`.
- Evolution: o `webhook/set` com os 6 eventos: `src/features/mensageria/gateways/evolution/index.ts:19-27` e `:318-332`. O desligar com `enabled: false`, só no webhook desta conexão: `src/features/mensageria/gateways/evolution/index.ts:334-353`. Citação no `quoted.key.id` (a confirmar na mídia e no áudio): `src/features/mensageria/gateways/evolution/index.ts:152-157`; na chegada, `contextInfo.stanzaId`: `src/features/mensageria/gateways/evolution/traduzir.ts:215-224` e `:284`. Limite de 25 MB: `src/features/mensageria/gateways/evolution/index.ts:29-32` e `:233-242`. Tamanho no webhook (`fileLength`): `src/features/mensageria/gateways/evolution/traduzir.ts:182-183` e `:280`. Edição e exclusão: `src/features/mensageria/gateways/evolution/traduzir.ts:238` e `:245`; na bolha, `src/features/plataforma/comum/Bolha.tsx:696-698` e `:1278`.
- Zernio: o webhook "Nina" e as sobras desligadas: `src/features/mensageria/gateways/zernio/index.ts:377-423`. O desligar com `isActive: false`: `src/features/mensageria/gateways/zernio/index.ts:425-437`. A assinatura: `src/features/mensageria/gateways/zernio/index.ts:233-247`. Citação no `replyTo` na saída: `src/features/mensageria/gateways/zernio/index.ts:324-327`; na chegada, os caminhos tentados: `src/features/mensageria/gateways/zernio/traduzir.ts:163-192`. Limite de 25 MB: `src/features/mensageria/gateways/zernio/index.ts:29` e `:286-297`. Tamanho no webhook: `src/features/mensageria/gateways/zernio/traduzir.ts:224-225`. A chave de controle nova a cada "Tentar de novo": `src/features/mensageria/nucleo/ciclo.server.ts:607-610`. O 422 de "envio incerto": `src/features/mensageria/gateways/zernio/index.ts:339-349`. O eco do celular com `source = whatsapp_business_app`: `docs/pesquisa-gateways-whatsapp.md:405`. Oficial (janela de 24 h): `drizzle/migrations/0000_nina_estrutura_inicial.sql:116` e `drizzle/migrations/0017_nina_lacunas_funcoes.sql:93-98`.

**SELECT: tabelas e colunas usadas, com a migration que cria cada uma**
- `configuracao` (`onboarding_concluido_em`): 0000:55-63. `worker_visto_em`: 0005:99-100. `voz_resposta`, `voz_id`, `voz_erro`: 0014:10-14.
- `conexoes` (`id`, `gateway`, `status`, `ativa`, `oficial`, `ultimo_erro`, `segredos`, `criado_em`, `atualizado_em`): 0000:86-121.
- `eventos_webhook` (`id`, `gateway`, `conexao_id`, `tipo`, `payload`, `recebido_em`, `processado_em`, `erro`, `tentativas`): 0000:233-245.
- `contato_identificadores` (`contato_id`, `tipo`, `valor`): 0000:158-166.
- `conversas` (`id`, `contato_id`, `modo`, `motivo_humano`, `aguardando_humano_desde`, `responder_apos`, `responsavel_id`, `devolvida_em`, `nao_lidas`, `criado_em`): 0000:169-188.
- `contexto_versoes` (`id`, os 8 campos, `criado_em`): 0000:195-209.
- `mensagens` (`conversa_id`, `conexao_id`, `direcao`, `origem`, `tipo`, `texto`, `status`, `erro`, `tentativas`, `midia_status`, `midia_tamanho`, `midia_tentativas`, `midia_mime`, `transcricao`, `id_externo`, `rodada_id`, `criado_em`): 0000:250-288. `responde_a_id`: 0005:70-71. `reenvios`: 0017:50-52.
- `rodadas` (`conversa_id`, `status`, `motivo`, `provedor`, `modelo`, `passos`, `tentativa`, `ferramentas`, `iniciada_em`, `terminada_em`): 0000:211-226. `foi_para_equipe`: 0005:89-90.
- `conversa_eventos` (`conversa_id`, `tipo`, `membro_id`, `de`, `motivo`, `por_envio`, `criado_em`): 0005:19-29.
- `ia_chamadas` (`rodada_id`, `tipo`, `provedor`, `modelo`, `tokens_entrada`, `tokens_saida`, `segundos_audio`, `custo_usd`, `custo_origem`, `criado_em`): 0000:331-351. `conversa_id`: 0005:93-94. `caracteres`: 0014:30-32.
- `ia_chaves` (`finalidade`, `provedor`, `modelo`, `status`, `ultimo_erro`, `validada_em`): 0000:65-84.
- `conexao_eventos` (`conexao_id`, `status_de`, `status_para`, `ativa_de`, `ativa_para`, `ultimo_erro`, `criado_em`): 0005:37-47.
- `auditoria` (`ator_membro_id`, `acao`, `alvo`, `detalhe`, `criado_em`): 0000:356-364. As chaves `gateway` e `webhook` do `detalhe`: `src/features/mensageria/configuracao/acoes.server.ts:316-321`.
- Valores de enum usados nos filtros: `telefone` (0000:21), `entrada` (0000:26), `conexao_desativada` (0000:35).
- `pg_catalog.pg_trigger` (`tgname`, `tgenabled`) é do próprio Postgres.
