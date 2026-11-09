# Pesquisa: gateways de WhatsApp para a Nina nova

Pesquisa feita em 28/10/2026 por um workflow de 12 agentes: 6 pesquisadores, um por tema, e 6 conferentes que checaram cada pesquisa contra a documentação oficial. Os agentes só leram páginas públicas e o código deste repositório. Nenhum criou conta, chamou API ou enviou mensagem.

Como ler: cada tema tem a pesquisa e, no fim, a **conferência**. Quando os dois divergem, vale a conferência (seção "Corrigido pela conferência"). O que está marcado como "não confirmado" precisa de teste antes de virar regra no código.

## Resumo comparativo

| | Meta direta | Zernio | Conector Lovable | Z-API | Evolution |
|---|---|---|---|---|---|
| Tipo | Oficial | Oficial por baixo (Cloud API; antiga Late) | Oficial por baixo (Cloud API, sem token na nossa mão) | Não oficial (QR code) | Não oficial (QR) ou ponte para a oficial; auto-hospedada |
| Guardar por conexão | phone_number_id, id da conta, token, app secret, verify token | API key, segredo do webhook, accountId | Nada da Meta (a chave fica com o Lovable) | instanceId, token, Client-Token | URL do servidor, instância, apikey |
| Validar o webhook | HMAC X-Hub-Signature-256 com o app secret | HMAC X-Zernio-Signature com segredo nosso | Não documentado | Não tem: token nosso na URL | Não tem: header fixo ou JWT nosso |
| Id da mensagem (anti-duplicata) | wamid | id do evento + wamid (platformMessageId) | Não documentado | messageId | key.id |
| Contato | Telefone ou BSUID (o telefone pode faltar desde abr/2026) | Telefone ou BSUID | Provavelmente igual à Meta | Telefone ou @lid | Telefone ou @lid |
| Mídia recebida | Só um id: buscar com token (link vale 5 min; id vale 7 dias) | Link que exige a API key (cerca de 7 dias) | Não documentado | Link público por 30 dias | base64 no webhook ou endpoint |
| Janela de 24h e templates | Sim | Sim | Sim | Não | Não (só na ponte oficial) |
| Custo | Por mensagem entregue; atendimento grátis até 1.000/número/mês desde 01/10/2026 | 2 contas grátis, depois US$ 6/3/1 por mês, mais as taxas da Meta | Taxas da Meta direto | R$ 99,99/mês por instância | Software grátis + servidor; a 2.4 vai exigir licença |
| Risco de bloqueio | Baixo | Baixo | Baixo | Alto | Alto (modo QR) |

O BSUID é o identificador do usuário que a Meta criou em 2026, diferente para cada empresa. O @lid é o identificador anônimo que o WhatsApp usa quando esconde o número.

### O que afeta o desenho do banco

- **O telefone pode faltar nos 5.** O contato precisa aceitar telefone vazio e guardar o identificador de cada gateway (BSUID ou @lid).
- **Anti-duplicata.** Todos reenviam webhook. A chave precisa ser única por conexão mais id externo, gravada com `ON CONFLICT DO NOTHING`.
- **Mensagens enviadas pelo próprio celular** chegam no mesmo webhook (fromMe, echoes ou `source = whatsapp_business_app`). A mensagem precisa guardar de onde veio.
- **Mídia.** Em 4 dos 5 gateways ela expira ou exige chave. É preciso copiar para o Storage logo na entrada, num passo da fila e não no próprio webhook.
- **Status de entrega e leitura** se casam pelo id externo que o envio devolve. Na Zernio, a resposta do envio não traz o wamid.
- **Janela de 24h** vale para os três gateways oficiais. A fila de envio precisa saber se a janela do contato está aberta.
- **Conector do Lovable.** Aceita 1 número por projeto, e só 1 projeto recebe as mensagens. O receptor tem que ser uma rota do app publicado. A documentação não mostra o formato, a assinatura, o envio nem a mídia, e a conexão não vai junto no remix.
- **Plataforma.**
  - Webhook como rota do app vai pelo git, mas só entra no ar depois de Publicar.
  - pgmq (fila) e pg_cron (de 1 a 59 s) existem, mas o schema `pgmq_public` não vem ligado.
  - Sem créditos, o backend pausa.

---


## 1. API oficial da Meta (Cloud API, direto)

_API oficial da Meta: WhatsApp Cloud API, usada direto (sem intermediário)_

### Resumo

É a API oficial do WhatsApp Business, mantida pela própria Meta e hospedada nos servidores dela. Chama-se pela Graph API, cuja versão mais nova é a v26.0, lançada em 29/07/2026. A v20.0 foi removida em 24/09/2026 e a v21.0 sai em 21/01/2027. Ela recebe por webhook (POST em JSON assinado com o app secret) e envia por POST /{phone_number_id}/messages com um token Bearer. Em 2026 houve mudanças grandes que afetam o desenho do banco: um novo identificador de usuário por portfólio (BSUID, que pode substituir o telefone), a "Messaging account" como nome novo da WABA, a cobrança das mensagens de atendimento a partir de 01/10/2026 e a cobrança específica de "AI Providers" no Brasil desde 11/03/2026.

### Credenciais e ids

| Nome | O que é | Onde obter | Segredo? |
|---|---|---|---|
| App ID (app Meta) | Identificador do app criado no Meta App Dashboard com o caso de uso 'Connect with customers through WhatsApp'. Os webhooks são configurados por app. | developers.facebook.com/apps > o app > Settings > Basic | não |
| App Secret | Chave usada para validar o header X-Hub-Signature-256 (HMAC-SHA256) de cada webhook recebido. | App Dashboard > Settings > Basic > App secret | sim |
| Business portfolio ID (Business Manager) | Portfólio de negócios dono do app, da WABA e dos números. Os limites de envio (tiers) e o escopo do BSUID são por portfólio. | Escolhido ou criado na criação do app; o id aparece em business.facebook.com > Business settings | não |
| WABA ID, agora chamado de Messaging account ID (waba_id) | Conta do WhatsApp Business. Concentra cobrança, limites de gasto e análises. Vem em entry[].id do webhook. A documentação de 2026 diz que o waba_id 'agora denota o ID da Messaging account', com o mesmo valor e formato. | App Dashboard > WhatsApp > API Setup (a página diz 'Save this ID for use in API calls'); também chega em entry[].id de cada webhook | não |
| Phone Number ID (phone_number_id) | Id do número comercial na API. Entra na URL de envio (/{phone_number_id}/messages), no upload de mídia e no registro. Chega em value.metadata.phone_number_id do webhook. É a chave natural da 'conexão' no nosso banco. | API Setup (campo From) ou WhatsApp Manager > Phone numbers; também no webhook | não |
| display_phone_number | Número comercial em formato legível, só para exibir. Chega em metadata.display_phone_number. | Webhook e WhatsApp Manager | não |
| Token de acesso permanente (system user access token) | Token Bearer de longa duração usado em todas as chamadas: envio, mídia, marcar como lida e registro. É gerado com as permissões business_management, whatsapp_business_management e whatsapp_business_messaging. A documentação diz que ele é 'long-lived' e que se escolhe a validade ao gerar; ela não afirma que nunca expira. | Business settings > System users > Add (Admin) > Assign assets: o app com Manage app e a conta WhatsApp com controle total > Generate token | sim |
| Business Integration System User token (só para Tech Provider ou Solution Partner) | Token por cliente, obtido trocando o 'code' devolvido pelo Embedded Signup (o cadastro embutido da Meta). É necessário para ser parceiro e para a Coexistence. | Troca server-to-server do code ao fim do Embedded Signup v4 | sim |
| Verify token do webhook | Texto escolhido por nós, que a Meta devolve em hub.verify_token na verificação GET. Comparamos com o valor guardado. Pode haver um por override de callback (por WABA ou por número). | Definido por nós e informado em App Dashboard > WhatsApp > Configuration, ou no corpo do override | sim |
| PIN de 6 dígitos (verificação em duas etapas) | Exigido em POST /{phone_number_id}/register. Se o número já tiver 2FA, usa-se o PIN existente. | Definido por nós no registro ou já existente no número | sim |
| messaging_account_id (opcional hoje) | Parâmetro novo no corpo do envio. Só é necessário quando o token tem acesso a mais de uma Messaging account no mesmo número. Fica obrigatório nesse caso na versão nova da API do 1º semestre de 2027 e em todas as versões no 1º semestre de 2028. | Client WhatsApp Business Accounts API ou API Setup | não |

### Identificadores

Mensagem: o id é o 'wamid' (ex.: wamid.HBgL...), em messages[].id na entrada e em messages[].id da resposta do envio. Os statuses[].id trazem o mesmo wamid da mensagem que enviamos. A Meta diz que há retentativas por até 7 dias e que duplicatas são possíveis; os POSTs podem vir em lote de até 1000 atualizações. Por isso a deduplicação deve ser por wamid (único por gateway e conexão), e os status devem ser casados pelo wamid guardado no envio.

Contato: hoje vêm contacts[].wa_id e messages[].from (telefone, sem '+') e contacts[].profile.name. Desde abril de 2026 também vêm contacts[].user_id e messages[].from_user_id, com o BSUID (identificador de usuário por portfólio de negócios). O formato é o código do país em 2 letras, um ponto e até 128 caracteres alfanuméricos (ex.: US.13491208655302741918). Pode vir também profile.username. Para quem adota username, 'from' e 'wa_id' PODEM SER OMITIDOS. O telefone só aparece se houver janela de 30 dias com aquele número, registro na Contact Book (agenda mantida pela Meta) ou se o usuário compartilhou o contato. A Meta recomenda usar o BSUID como chave principal e guardar o telefone quando existir. O BSUID é diferente em cada portfólio e é regenerado quando o usuário troca de número. A troca chega como mensagem type 'system', com subtipo user_changed_number ou user_changed_user_id, trazendo previous_user_id. Desde julho de 2026 dá para enviar usando 'recipient' (BSUID) no lugar de 'to'. Há também parent_user_id (formato US.ENT....) para negócios gerenciados com vários portfólios. Nos status: recipient_id (telefone, pode faltar) e recipient_user_id (BSUID, quase sempre presente).

Conexão/instância: metadata.phone_number_id identifica o número que recebeu. entry[].id é a WABA/Messaging account. Um mesmo app pode receber webhooks de várias WABAs e números, então o roteamento para a conexão do nosso banco deve ser por phone_number_id.

### Recebimento (webhook)

**Configuração.** 1) App Meta com o caso de uso WhatsApp > Configuration: informar a Callback URL (HTTPS com certificado válido; autoassinado não é aceito) e o Verify token, e assinar o campo 'messages' (os demais são opcionais: account_update, message_template_status_update, phone_number_quality_update, business_capability_update, account_alerts, smb_message_echoes, history, smb_app_state_sync etc.). 2) Verificação: a Meta faz um GET com hub.mode=subscribe, hub.verify_token e hub.challenge; respondemos 200 com o valor de hub.challenge, só se o token conferir (senão, 400). 3) O app precisa estar assinado na Messaging account (WABA): a documentação manda 'subscribe your app to webhooks on the customer's Messaging account', e o endpoint usado para isso e para o override é /{waba_id}/subscribed_apps. 4) Callback por conexão é possível: POST /{waba_id}/subscribed_apps com override_callback_uri e verify_token, ou POST /{phone_number_id} com webhook_configuration.override_callback_uri. A precedência é número > WABA > padrão do app. O override vale só para messages, calls e standby; webhooks de template e de conta vão sempre para o callback padrão do app. 5) O app precisa estar em modo Live (alguns webhooks não saem em modo Dev). 6) Permissões: whatsapp_business_messaging (messages) e whatsapp_business_management (os demais). Payload de até 3 MB. Não há histórico de webhooks por API, então guardar o payload bruto.

**Validação de origem.** Header X-Hub-Signature-256 no formato 'sha256=<hex>'. Calcular HMAC-SHA256 do corpo com o App Secret como chave e comparar com o valor depois de 'sha256='. Se bater, responder 200; se não, 400. Prática recomendada (não está escrita na página atual): calcular sobre o corpo cru, exatamente como chegou, e nunca sobre o JSON re-serializado, comparando em tempo constante. Responder 200 rápido e processar depois, porque qualquer resposta diferente de 200 gera retentativa por até 7 dias. Opcionais: mTLS (recomendado pela Meta no lugar de lista de IPs) e IPs do AS32934, que mudam periodicamente.

**Eventos.**

- messages > value.messages[] type=text: text.body
- messages > type=image | video | document | audio | sticker: objeto do tipo com id, mime_type, sha256, url (liberado aos poucos desde nov/2025) e caption; document traz também filename; audio traz voice (true quando é áudio gravado no app)
- messages > type=interactive: interactive.type = button_reply {id,title} | list_reply {id,title,description} | product; context.id = wamid da mensagem com os botões
- messages > type=button: clique em botão de resposta rápida de template (campo citado na doc, formato não conferido nesta pesquisa)
- messages > type=reaction: reaction {message_id, emoji}; reação removida = mesmo evento SEM o campo emoji
- messages > context {from, id}: resposta citando outra mensagem
- messages > referral: mensagem vinda de anúncio Click to WhatsApp (source_url, source_id, source_type, ctwa_clid...)
- messages > type=system: user_changed_number / user_changed_user_id (troca de BSUID, traz previous_user_id)
- messages > type=unsupported com errors[] (desde nov/2025 informa o tipo real)
- messages > value.statuses[]: sent, delivered, read, played (voice note ouvida pela 1ª vez) e failed (com errors[])
- messages > value.errors[]: erros de sistema, app ou conta
- smb_message_echoes / history / smb_app_state_sync: só na Coexistence (mensagens enviadas pelo app, histórico de até 180 dias e contatos)
- account_update, phone_number_quality_update (inclui THROUGHPUT_UPGRADE), business_capability_update, account_alerts, message_template_status_update: eventos de gestão

**Exemplo de mensagem de texto recebida.**

```
{"object":"whatsapp_business_account","entry":[{"id":"<WABA_ID>","changes":[{"field":"messages","value":{"messaging_product":"whatsapp","metadata":{"display_phone_number":"15550783881","phone_number_id":"106540352242922"},"contacts":[{"profile":{"name":"Sheena Nelson","username":"realsheenanelson"},"wa_id":"16505551234","user_id":"US.13491208655302741918"}],"messages":[{"from":"16505551234","from_user_id":"US.13491208655302741918","id":"wamid.HBgLMTY1MDM4Nzk0MzkVAgASGBQzQTRBNjU5OUFFRTAzODEwMTQ0RgA=","timestamp":"1749416383","type":"text","text":{"body":"Does it come in another color?"}}]}}]}]}  (wa_id e from podem faltar quando o usuário tem username; username só existe se ele adotou um)
```

**Mídia recebida.** O webhook traz só o media id, além de mime_type, sha256, caption e filename (e, aos poucos, a 'url'). Para baixar: GET https://graph.facebook.com/v26.0/{media_id} com Bearer (o parâmetro phone_number_id é opcional) devolve {url, mime_type, sha256, file_size, id}. A url vale 5 minutos e o download também exige o header Authorization: Bearer; um 404 pede nova url. O media id recebido por webhook vale 7 dias, então a mídia deve ser baixada logo e copiada para o nosso Storage. Mídia acima de 100 MB não chega: vem o erro 131052. Voice note chega como audio com mime 'audio/ogg; codecs=opus' e voice=true.

**Status de entrega e leitura.** Webhook 'messages' com value.statuses[]: {id: wamid enviado, status: sent|delivered|read|played|failed, timestamp, recipient_id (telefone, pode faltar), recipient_user_id (BSUID), biz_opaque_callback_data (se enviado), pricing {billable (obsoleto), pricing_model:'PMP', type:'regular'|'free_customer_service', category}, errors[] só em failed}. O objeto 'conversation' sumiu na v24.0+ (exceto em free entry point). O pricing vem no sent OU no delivered/read, nunca nos dois. Se a leitura é imediata, o 'delivered' pode não vir. Cada mensagem gera até 3 webhooks de status (mais o played para voice). A ordem não é garantida, então a atualização de status deve só avançar (nunca voltar de read para delivered). A documentação não diz se o 'read' depende de o usuário ter a confirmação de leitura ativa.

### Envio

**Autenticação.** Header Authorization: Bearer <system user token> + Content-Type: application/json. Base: https://graph.facebook.com/v26.0. O token é opaco e não deve ser decodificado.

**Endpoints.**

- Texto: POST /v26.0/{phone_number_id}/messages {messaging_product:'whatsapp', recipient_type:'individual', to:'+5511...' (ou recipient:'<BSUID>'), type:'text', text:{body, preview_url?}} -> {messaging_product, contacts:[{input, wa_id}], messages:[{id:'wamid...', message_status?}]}
- Responder citando: mesmo corpo + context:{message_id:'<wamid>'} (a doc cita 'contextual replies'; o nome do campo não foi conferido na página lida)
- Imagem/vídeo/documento: type:'image'|'video'|'document', com o objeto {id:'<media_id>'} OU {link:'https://...'} + caption (document também aceita filename). A Meta recomenda id por desempenho; link é cacheado por 10 min
- Áudio/voice note: type:'audio', audio:{id ou link, voice:true}. Voice exige .ogg com codec OPUS mono; o ícone de play só aparece até 512 KB
- Upload de mídia: POST /v26.0/{phone_number_id}/media (multipart: file, type, messaging_product='whatsapp') -> {id}. O id vale 30 dias. DELETE /{media_id} apaga
- Reação: type:'reaction', reaction:{message_id, emoji} (tipo listado como suportado; corpo conferido só no webhook de entrada)
- Template (fora da janela de 24h): type:'template', template:{name, language:{code:'pt_BR'}, components:[...]} (estrutura conhecida, mas a página de templates não foi lida nesta pesquisa)
- Marcar como lida + digitando: POST /v26.0/{phone_number_id}/messages {messaging_product:'whatsapp', status:'read', message_id:'<wamid recebido>', typing_indicator:{type:'text'}} -> {success:true}. O indicador some ao responder ou após 25 s. Sem typing_indicator, só marca como lida
- Registrar número: POST /v26.0/{phone_number_id}/register {messaging_product:'whatsapp', pin:'123456'}. Máximo de 10 tentativas por 72 h (erro 133016)
- Callback por conexão: POST /v26.0/{waba_id}/subscribed_apps {override_callback_uri, verify_token} ou POST /v26.0/{phone_number_id} {webhook_configuration:{override_callback_uri, verify_token}}

**Mídia enviada.** Por upload (media id, válido por 30 dias) ou por link público. Limites: áudio de 16 MB (AAC, AMR, MP3, M4A, OGG/OPUS mono), documento de 100 MB (TXT, XLS(X), DOC(X), PPT(X), PDF), imagem de 5 MB (JPEG, PNG 8 bits RGB/RGBA), vídeo de 16 MB (MP4 ou 3GP com H.264+AAC), sticker WebP (100 KB estático, 500 KB animado). O áudio da IA (TTS) precisa sair em OGG/OPUS mono com voice:true para aparecer como voice note e gerar o status 'played'. O MIME precisa bater com a extensão.

**Regras e limites.** Janela de atendimento de 24 h: abre e renova a cada mensagem ou ligação do usuário. Dentro dela vale mensagem livre (service); fora, só template aprovado (marketing, utility ou authentication). Sempre exige opt-in. TTL padrão de 30 dias (authentication: 10 min). A ordem de entrega não é garantida: para sequências, a Meta sugere esperar o 'delivered' antes da próxima. Throughput: 80 mps por número (entrada + saída); sobe automaticamente para 1.000 mps se o portfólio tiver limite ilimitado, envio a 100 mil ou mais usuários únicos fora da janela em 24 h e qualidade de no mínimo YELLOW. Na Coexistence, fica fixo em 20 mps. Erro 130429 = estourou o throughput. Pair rate limit (muitas mensagens para o MESMO usuário em pouco tempo) = erro 131056; o valor exato não foi confirmado na doc oficial. Messaging limit (usuários únicos fora da janela em 24 h móveis, por PORTFÓLIO): começa em 250, sobe para 2.000 (verificando o negócio ou com 2.000 templates de alta qualidade em 30 dias) e depois automaticamente para 10 mil, 100 mil e ilimitado. Respostas dentro da janela não contam. É consultado pelo campo whatsapp_business_manager_messaging_limit (messaging_limit_tier está descontinuado).

### Diferenças importantes

- Único gateway com regra de janela de 24 h: fora dela, a SDR só pode mandar template aprovado. A fila de envio precisa saber se a janela do contato está aberta (data da última mensagem recebida) e, se não estiver, usar template ou não enviar.
- O contato pode NÃO ter telefone: desde abril de 2026 o identificador estável é o BSUID (user_id), por portfólio, e wa_id/from podem ser omitidos para quem adota username. A tabela de contatos precisa aceitar telefone nulo, ter uma coluna de id externo do gateway (BSUID) e tratar as mensagens 'system' de troca de BSUID (previous_user_id). Os gateways não oficiais (Z-API, Evolution) usam telefone ou LID, que são outra coisa.
- Mídia recebida não vem como arquivo nem como URL pública: é preciso um GET com token para obter uma URL de 5 minutos e outro GET autenticado para baixar. O id expira em 7 dias, então a mídia deve ser copiada para o Storage logo na entrada.
- Um único app/webhook recebe todos os números e WABAs: o roteamento para a 'conexão' do nosso banco é por metadata.phone_number_id. Dá para ter callback por número via override, se quisermos uma URL por conexão.
- Assinatura HMAC com o App Secret (um por app, não por número): se usarmos um app só para várias conexões, o segredo de validação é o mesmo para todas.
- Status vêm no mesmo campo 'messages' (statuses[]) e incluem 'played' para voice note. Não há status 'pending' nem 'server_ack' como nos não oficiais. O pricing do status informa a categoria cobrada.
- Marcar como lida e o indicador de digitação são uma única chamada (status:'read' + typing_indicator), que dura no máximo 25 s.
- Cobrança por mensagem entregue. A partir de 01/10/2026 as mensagens de atendimento (service) só são grátis até 1.000 por número por mês, e utility dentro da janela deixou de ser grátis. Os não oficiais não cobram por mensagem.
- AI Providers: a Meta cobra por mensagem de atendimento enviada por 'AI Providers' para usuários do Brasil desde 11/03/2026 (Itália e Europa deixaram de ser cobradas em 13/05/2026; o Brasil continua). Pela definição, isso parece valer para quem PROVÊ IA como serviço (LLMs, assistentes de uso geral), não para a empresa que usa uma SDR própria para atender os próprios clientes. Se o produto for vendido a terceiros, isso precisa ser revisto.
- Coexistence (o mesmo número no app WhatsApp Business e na API): o Brasil é suportado. Exige ser Tech Provider ou Solution Partner com Embedded Signup (as v2 e v3 foram descontinuadas em 15/10/2026, então só a v4), app na versão 2.24.17 ou superior e throughput fixo de 20 mps. Mensagens enviadas pelo celular chegam por smb_message_echoes (precisam entrar na tabela de mensagens como 'enviadas por humano'), e há histórico de até 180 dias via 'history'. Se o celular ficar cerca de 14 dias inativo, pode vir PARTNER_REMOVED. Grupos, listas de transmissão, mensagens temporárias e de visualização única não são suportados ou são desligados.
- Messaging account: em 2026 a Meta renomeou a WABA para 'Messaging account' e criou o messaging_account_id opcional no envio (obrigatório em alguns casos a partir de 2027/2028). Convém já ter essa coluna na tabela de conexões.

### Custo

Modelo atual: cobrança por mensagem ENTREGUE (per-message pricing, pricing_model 'PMP', desde 01/07/2025). O preço depende da categoria e do país do destinatário. Mensagem do usuário para a empresa não é cobrada. Categorias: marketing, utility, authentication (templates, enviáveis a qualquer hora), service (texto livre dentro da janela de 24 h) e 'Meta Business Agent' (US$ 2,00 por 1 milhão de tokens). Mudanças de 01/10/2026: cada número tem 1.000 mensagens service grátis por mês, sem acumular, e a partir da 1.001ª elas são cobradas (era tudo grátis desde 11/2024). Utility dentro da janela também passou a ser cobrada. Sem método de pagamento, as service acima da franquia não são entregues. Free entry point: até 7 dias grátis quando a conversa começa por anúncio Click to WhatsApp. AI Providers: cobrança extra por mensagem service para usuários do Brasil desde 11/03/2026 (valor na rate card da Meta, não confirmado aqui; reportagem da TechCrunch, não oficial, cita US$ 0,0625). Os preços só mudam em 1º de janeiro, abril, julho ou outubro. Moeda: BRL disponível, com migração até 30/06/2027. Valor por mensagem no Brasil para cada categoria: não confirmado (está nas rate cards CSV/PDF da Meta, que não foram abertas). A API em si, a hospedagem e os webhooks não têm mensalidade.

### Incertezas da pesquisa

- Valor por mensagem no Brasil (marketing, utility, authentication, service e AI Provider): não confirmado. Está nas rate cards CSV/PDF da Meta (atualizadas em 15/10/2026), que não foram abertas. O valor de US$ 0,0625 para AI Provider vem da TechCrunch (não oficial).
- Se a nossa SDR se enquadra como 'AI Provider' (cobrança extra no Brasil): pela definição oficial, parece que não, quando a empresa usa a IA para atender os próprios clientes. A página não trata explicitamente desse caso nem do caso de vender a SDR a outras empresas.
- Pair rate limit (envio para o mesmo usuário): o erro 131056 existe, mas o limite exato (ex.: '1 mensagem a cada 6 s') não foi confirmado em fonte oficial. Isso importa para a SDR que manda várias mensagens seguidas.
- Cálculo do X-Hub-Signature-256: a página atual não fala de escape Unicode nem diz explicitamente para usar o corpo cru. Usar o corpo cru é prática recomendada, não texto oficial. Também não foi confirmado se o override de callback mantém a assinatura com o App Secret do mesmo app (é o esperado).
- Campo context.message_id no envio (responder citando), o corpo exato do template e a estrutura do webhook 'button' (clique em botão de template): não conferidos nas páginas lidas, embora sejam de uso comum.
- Os campos de image e video recebidos (id, mime_type, sha256, caption, url) foram inferidos pelo padrão de audio e document; as páginas desses dois tipos não foram abertas.
- O endpoint POST /{waba_id}/subscribed_apps para assinar o app sem override só aparece de forma indireta (na página de override e como 'subscribe your app to webhooks on the Messaging account').
- A validade do token de system user: a doc diz 'long-lived' e que se escolhe a expiração ao gerar; não afirma que é permanente.
- Uma empresa direta (sem ser Tech Provider ou Solution Partner) usar Coexistence: a doc lista como requisito ser Solution Partner ou Tech Provider; não foi confirmado se há outro caminho.
- Lista atual de países da Coexistence: o Brasil é suportado segundo várias fontes não oficiais e o changelog oficial; a lista oficial completa não foi lida.
- Parte da página de BSUID (cerca de 88 mil caracteres, incluindo uma atualização de 23/10/2026) não foi lida.

### Fontes

- [Introducing Graph API v26.0 and Marketing API v26.0 (29/07/2026)](https://developers.facebook.com/blog/post/2026/07/29/introducing-graph-api-v26-and-marketing-api-v26/)
- [WhatsApp Business Platform - Changelog](https://developers.facebook.com/documentation/business-messaging/whatsapp/changelog/)
- [Webhooks - overview](https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/overview.md)
- [Create a webhook endpoint (verificação GET e X-Hub-Signature-256)](https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/create-webhook-endpoint.md)
- [Webhook overrides](https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/override.md)
- [Webhook messages - components](https://developers.facebook.com/docs/whatsapp/cloud-api/webhooks/components)
- [Webhook reference - audio](https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/reference/messages/audio.md)
- [Webhook reference - document](https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/reference/messages/document.md)
- [Webhook reference - interactive](https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/reference/messages/interactive.md)
- [Webhook reference - reaction](https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/reference/messages/reaction.md)
- [Webhook reference - status](https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/reference/messages/status.md)
- [Business-scoped user IDs (BSUID)](https://developers.facebook.com/documentation/business-messaging/whatsapp/business-scoped-user-ids.md)
- [Send messages](https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/send-messages.md)
- [Audio messages](https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/audio-messages.md)
- [Media (upload, download, tipos e tamanhos)](https://developers.facebook.com/documentation/business-messaging/whatsapp/business-phone-numbers/media.md)
- [Typing indicators](https://developers.facebook.com/documentation/business-messaging/whatsapp/typing-indicators.md)
- [Onboard WhatsApp Business app users (Coexistence)](https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/onboarding-business-app-users.md)
- [Embedded Signup overview](https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/overview.md)
- [Messaging limits](https://developers.facebook.com/documentation/business-messaging/whatsapp/messaging-limits.md)
- [Throughput](https://developers.facebook.com/documentation/business-messaging/whatsapp/throughput.md)
- [Access tokens](https://developers.facebook.com/documentation/business-messaging/whatsapp/access-tokens.md)
- [Get started](https://developers.facebook.com/documentation/business-messaging/whatsapp/get-started.md)
- [Phone number registration](https://developers.facebook.com/documentation/business-messaging/whatsapp/business-phone-numbers/registration.md)
- [Managing messaging accounts (account model evolution)](https://developers.facebook.com/documentation/business-messaging/whatsapp/account-model-evolution/messaging.md)
- [Pricing on the WhatsApp Business Platform](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing.md)
- [New pricing policy for AI Providers](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing/ai-providers.md)
- [Índice da documentação (llms.txt)](https://developers.facebook.com/documentation/business-messaging/whatsapp/llms.txt)
- [TechCrunch - cobrança de AI Providers no Brasil (valor US$ 0,0625)](https://techcrunch.com/?p=3099928) (não oficial)
- [YCloud - mudança de preços de 01/10/2026](https://www.ycloud.com/blog/whatsapp-api-message-pricing-update-effective-october-1-2026) (não oficial)
- [DoubleTick - erro 131056 (pair rate limit)](https://learn.doubletick.io/understanding-whatsapp-error-code-131056-pair-rate-limit) (não oficial)
- [Chakra - Coexistence FAQ (países, Brasil suportado)](https://help.chakrahq.com/chat/faqs/coexistence-faqs) (não oficial)
- [360dialog - uso simultâneo do app e da Cloud API](https://docs.360dialog.com/partner/waba-management/phone-number-and-hosting/using-whatsapp-app-and-cloud-api-simultaneously) (não oficial)

### Conferência

**Veredito.** Sim, a pesquisa é confiável: quase tudo o que ela afirma confere com a documentação oficial atual, incluindo endpoints, validação do webhook, wamid, BSUID, regras de mídia, limites e as mudanças de preço de 01/10/2026. Há poucos ajustes a fazer. A Messaging account não é só um novo nome da WABA, e sim uma divisão em duas contas. O override de callback cobre mais campos do que a pesquisa diz. As listas de pricing.type e de campos de mídia estão incompletas. E a "recomendação da Meta de usar o BSUID como chave principal" não aparece na documentação.

**Corrigido pela conferência** (vale sobre o texto da pesquisa):

- **Pesquisa dizia:** Em 2026 a Meta renomeou a WABA para 'Messaging account' (a Messaging account seria o nome novo da WABA).
  **Correção:** Não é uma simples troca de nome. A WABA está sendo dividida em duas contas. A WhatsApp account (WAAC) guarda o número, o perfil e os usernames. A Messaging account guarda templates, cobrança e as assinaturas de webhook. O WABA ID atual passa a identificar a Messaging account, com o mesmo valor e o mesmo nome de campo waba_id. Um número pode ter mais de uma Messaging account. As fases são: Fase 1 desde 23/09/2026, sem mudança de código; Fase 2 no 1º semestre de 2027, com IDs de WAAC, o tópico de webhook 'whatsapp_account' e messaging_account_id obrigatório na versão nova quando houver várias contas; Fase 3 no 1º semestre de 2028, quando as APIs que hoje usam o phone_number_id no caminho passam a exigir o ID da WAAC. O alias paid_messaging_account_id deve ser trocado por messaging_account_id até 31/12/2026.
  **Fonte:** https://developers.facebook.com/documentation/business-messaging/whatsapp/account-model-evolution.md e https://developers.facebook.com/documentation/business-messaging/whatsapp/whatsapp-business-accounts
- **Pesquisa dizia:** O override de callback vale só para messages, calls e standby.
  **Correção:** A página lista mais campos afetados pelo override: messages, message_echoes, calls, consumer_profile, messaging_handovers, standby, os campos group_*, smb_message_echoes, smb_app_state_sync, history e account_settings_update. Os webhooks de template (message_template_status_update, message_template_quality_update, message_template_components_update, template_category_update) e os de conta (account_update, account_review_update, account_alerts) vão sempre para o callback padrão do app.
  **Fonte:** https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/override.md
- **Pesquisa dizia:** pricing no status: type 'regular' | 'free_customer_service'.
  **Correção:** A lista oficial de pricing.type tem quatro valores: regular, free_customer_service, free_entry_point e free_group_customer_service. pricing.category tem: authentication, authentication-international, marketing, marketing_lite, utility, service, referral_conversion, group_marketing, group_service e group_utility. Existe ainda subtype = paid_exempt, que vale desde 12/10/2026 para governos e ONGs elegíveis.
  **Fonte:** https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/reference/messages/status.md
- **Pesquisa dizia:** pricing.billable é obsoleto.
  **Correção:** Ainda não é obsoleto. A documentação diz que o campo 'will be deprecated in a future versioned release' e recomenda usar pricing.type e pricing.category.
  **Fonte:** https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/reference/messages/status.md
- **Pesquisa dizia:** Nos status, recipient_user_id (BSUID) está 'quase sempre presente'.
  **Correção:** A página de BSUID diz que recipient_user_id é 'always included regardless of how the message was sent'. Quem pode faltar é o recipient_id (telefone), quando o usuário adotou username e o telefone não pode ser incluído. Em grupos, recipient_id traz o ID do grupo, não o telefone.
  **Fonte:** https://developers.facebook.com/documentation/business-messaging/whatsapp/business-scoped-user-ids.md
- **Pesquisa dizia:** Mídia recebida (image, video, document, audio, sticker) traz id, mime_type, sha256, url e caption.
  **Correção:** Os campos variam por tipo. image e video têm caption, mime_type, sha256, id e url. document tem esses mesmos campos e mais filename. audio não tem caption e tem voice (booleano). sticker não tem caption e tem animated (booleano). A url está sendo liberada aos poucos desde 12/11/2025 e mesmo assim exige o token para baixar.
  **Fonte:** https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/reference/messages/image.md, .../video.md, .../document.md, .../audio.md, .../sticker.md
- **Pesquisa dizia:** Messaging limit sobe de 250 para 2.000 verificando o negócio ou com 2.000 templates de alta qualidade em 30 dias.
  **Correção:** O caminho sem verificação é entregar 2.000 mensagens fora da janela, para números únicos, em 30 dias móveis, usando templates de alta qualidade. Depois a Meta analisa a qualidade e aprova ou nega. A partir de 2.000, o limite sobe um nível se o negócio usou pelo menos metade do limite atual nos últimos 7 dias com qualidade alta, e a mudança ocorre em até 6 h.
  **Fonte:** https://developers.facebook.com/documentation/business-messaging/whatsapp/messaging-limits.md

**Não confirmado:**

- 'A Meta recomenda usar o BSUID como chave principal': a página de BSUID não traz essa recomendação, nem nos 188 mil caracteres lidos por inteiro. Ela só orienta a 'build logic to support handling multiple identifiers' e a ligar esses identificadores ao CRM. Usar o BSUID como chave é uma decisão nossa, não uma regra da Meta.
- 'Cada mensagem gera até 3 webhooks de status': não aparece na referência de status. A página só confirma que o pricing vem uma vez (no sent ou no delivered/read) e que o delivered pode não vir quando a leitura é imediata.
- Valor do pair rate limit (ex.: 1 mensagem a cada 6 s): a página oficial de erros descreve o 131056 apenas como 'Too many messages ... to the same recipient phone number in a short period of time', sem número. O valor de cerca de 6 s vem só de fontes não oficiais (WATI, its.com.pk).
- Valor de US$ 0,0625 para AI Provider no Brasil: a página oficial não traz o valor (só links para CSV/PDF). A fonte continua sendo só a TechCrunch, que não é oficial.
- 'Rate cards atualizadas em 15/10/2026': a página de preços diz só que as tarifas valem desde 01/10/2026, no fuso da Messaging account, e não informa data de publicação. A data de 15/10/2026 que confere é outra: o fim do Embedded Signup v2/v3 (e o fim da cobrança de AI Provider na Turquia).
- Coexistence no Brasil: a página oficial de onboarding não lista países. O suporte ao Brasil só aparece em fontes não oficiais (Chakra, 360dialog). A página também só descreve o fluxo para Solution Partner ou Tech Provider, sem caminho para uma empresa direta.
- Calcular o HMAC sobre o corpo cru e o escape de Unicode: a página oficial não fala disso. A prática continua recomendada, mas não está escrita pela Meta.
- Se o override de callback mantém a assinatura com o App Secret do mesmo app: a página de override não trata disso (é o esperado).
- Validade do token de system user: a documentação diz 'long-lived' e que se escolhe a expiração ao gerar, sem citar opção 'nunca expira'. Pode ser criado com papel Admin ou Employee, não só Admin.
- Estrutura exata do corpo de template (components, parâmetros): não conferida nesta revisão.
- Como chega uma mensagem apagada pelo usuário (revoke): 'revoke' não está na lista de unsupported.type. Não foi confirmado se a mensagem apagada gera webhook.
- Webhook 'message_echoes' (diferente de smb_message_echoes): aparece na lista de campos do override, mas as páginas de referência retornaram 404. Não foi confirmado o que dispara.

**Lacunas que importam para o desenho:**

- Itens que a pesquisa marcou como dúvida e que agora estão CONFIRMADOS na doc oficial: (1) responder citando usa context:{message_id:'<wamid>'}; uma reação não pode ser resposta contextual, e template não mostra a bolha de citação; (2) assinar o app na WABA é POST /{waba_id}/subscribed_apps sem corpo, que devolve {success:true}, e as assinaturas de webhook pertencem à Messaging account; (3) o webhook type=button traz context{from,id} e button{payload,text}; (4) os campos de image e video conferem; (5) a descrição oficial do 131056 existe, sem valor numérico.
- Banco, tabela de conexões: além de phone_number_id, waba_id (= Messaging account) e messaging_account_id, reservar uma coluna nula para o ID da WhatsApp account (WAAC). Na Fase 3 (1º semestre de 2028), as chamadas que hoje usam phone_number_id no caminho passam a exigir o ID da WAAC.
- Banco, tabela de mensagens: o tipo 'unsupported' precisa de lugar próprio. Edições feitas pelo usuário chegam como type=unsupported com unsupported.type='edit', sem o texto novo. Enquetes (poll_creation, poll_update), pin, gif, link_preview, group_invite etc. chegam do mesmo jeito, com o erro 131051 (tipo não suportado) ou 131060 (mensagem indisponível). Convém gravar o tipo real e o código de erro, sem conteúdo.
- Grupos: a Cloud API hoje envia e recebe em grupos (recipient_type='group', recipient_participant_id, categorias group_*, tipo free_group_customer_service). A função de entrada precisa decidir se ignora ou separa mensagens de grupo, para a SDR não responder em grupo.
- Fila de envio: separar o erro definitivo do erro que permite tentar de novo. São definitivos: 131047 (mais de 24 h desde a última resposta do usuário, então só template), 131026 (não entregável), 131049 (template barrado por 'ecosystem engagement', esperar 24 h) e 368 (conta restrita). Permitem nova tentativa: 130429 (throughput do número), 80007 (limite da WABA) e 131056 (limite por destinatário; esperar só aquele contato, sem parar a fila toda).
- Envio por telefone: o 'to' deve levar '+' e o código do país. Sem o '+', a Meta acrescenta o código do país do número comercial, o que pode entregar a mensagem a outra pessoa. Se 'to' e 'recipient' (BSUID) forem enviados juntos, o telefone prevalece. A resposta 200 do envio só indica que a Meta aceitou a mensagem, não que ela foi entregue. message_status só vem em template sujeito a pacing (o envio em ritmo controlado que a Meta aplica a templates).
- Marcar como lida: a chamada também marca as mensagens anteriores da conversa individual (em grupo, não) e só vale até 30 dias após o recebimento. Para o lote (batch) da SDR, basta uma chamada com o wamid mais recente, com typing_indicator. O indicador some ao responder ou após 25 s.
- Mídia: o link enviado fica em cache por 10 min na Meta. Se o áudio de TTS for regravado na mesma URL, acrescentar um parâmetro aleatório na URL. Na Coexistence, o histórico de 180 dias só traz mídia dos últimos 14 dias e não inclui grupos.
- Custo: a página oficial de preços cita US$ 0,0068 por mensagem ('0.68 ¢') como a 'current rate for utility and authentication messages to users in Brazil' e usa esse valor para comparar com as mensagens service. É o único número oficial para o Brasil encontrado. Os demais (marketing, service, AI Provider) estão só nos CSV/PDF.
- Operação: desde 01/10/2026, sem método de pagamento a Meta para de entregar mensagens service depois das 1.000 grátis por número por mês. Contas não migradas para BRL deixam de ter mensagens entregues depois de 30/06/2027. Os dois casos derrubam a SDR sem erro de código nosso, então é bom monitorar.
- Contact Book: os dados da agenda mantida pela Meta só preenchem os webhooks, não as respostas da API. O telefone de um contato pode aparecer no webhook e não aparecer em consultas.
- Status: a ordem não é garantida e um status só vira 'read' se já tiver sido 'delivered' (o delivered pode ser pulado se a leitura for imediata). Por isso, a atualização de status no banco só deve avançar. O 'played' para voice note começou em 17/03/2026.
- Changelog: a página de changelog lida só tinha entradas de 2026 até 12/05/2026. As datas de 15/10/2026 (fim do Embedded Signup v2/v3) e 23/09/2026 (Fase 1 das contas) foram confirmadas nas páginas de versões e de account model, não no changelog.

---

## 2. Zernio

_Zernio (zernio.com, antiga Late / getlate.dev): API REST que fica por cima da WhatsApp Cloud API oficial da Meta_

### Resumo

A Zernio é uma API REST comercial que, até 2026, se chamava Late (getlate.dev). Nasceu como API de publicação em redes sociais e em junho de 2026 lançou a "Zernio WhatsApp API". Ela não é uma API não oficial: conecta o número pelo Embedded Signup da Meta (o cadastro em janela da própria Meta), trabalha sobre a WhatsApp Cloud API oficial com uma WABA (conta do WhatsApp Business na Meta) em nome do cliente, e a Meta cobra os templates direto nessa WABA. O site mostra o selo "Meta Business Partners", mas não encontrei confirmação de que ela seja BSP (provedor oficial de soluções de negócio) nem Tech Provider registrada na Meta. A mesma API cobre Instagram, Facebook, Telegram, SMS, iMessage e outros canais, num formato de inbox único.

### Credenciais e ids

| Nome | O que é | Onde obter | Segredo? |
|---|---|---|---|
| API key (ZERNIO_API_KEY) | Chave da conta Zernio. Formato: sk_ seguido de 64 caracteres hexadecimais (67 no total). Vai no header Authorization: Bearer em todas as chamadas, inclusive no download de mídia. Chaves sk_ antigas da Late continuam valendo. | Painel da Zernio (app/dashboard), seção de API keys | sim |
| Webhook secret | Segredo que NÓS escolhemos e mandamos ao criar o webhook (POST /v1/webhooks/settings, campo secret). A Zernio não gera esse valor. Ele serve para validar o HMAC-SHA256 do header X-Zernio-Signature. | Gerado por nós e informado na criação ou atualização do webhook | sim |
| webhookId (_id) | Id da configuração de webhook na Zernio. Usado para testar, atualizar, reativar (isActive: true) ou apagar o webhook. | Resposta de POST /v1/webhooks/settings (webhook._id) | não |
| profileId | Perfil da Zernio (agrupador de contas). Obrigatório para iniciar a conexão do WhatsApp. Um número só fica ativo em um perfil. | Painel ou API de profiles; volta também em account.profileId nos webhooks | não |
| accountId | Id da conta WhatsApp conectada (um por número). É o id principal da conexão: vai no corpo de todo envio e no download de mídia, e chega em account.accountId nos webhooks. Na nossa tabela de conexões, é o campo que ligaria a mensagem recebida à conexão certa. | Volta no redirect_url depois do fluxo de conexão (GET /v1/connect/whatsapp) e em GET /v1/accounts | não |
| conversationId | Id interno da conversa na Zernio. Necessário para responder (POST /v1/inbox/conversations/{conversationId}/messages). | conversation.id no webhook message.received, ou na resposta de POST /v1/inbox/conversations | não |
| phoneNumberId / wabaId da Meta | Ids da Meta para o número e para a WABA. A documentação lida não mostra se nem onde a Zernio expõe esses ids. Não é preciso guardá-los para usar a Zernio. | não confirmado | não |
| Token System User da Meta (opcional) | Caminho alternativo para conectar um número próprio por credenciais (POST /v1/connect/whatsapp/credentials). A página não detalha o fluxo. | Meta Business Manager (usuário do sistema), se não usar o Embedded Signup | sim |

### Identificadores

Chave para não duplicar: o id do evento (payload.id, um UUID que também vem nos headers X-Zernio-Event-Id e X-Late-Event-Id). Ele é estável entre retentativas e reenvios, e a entrega é "pelo menos uma vez", então a documentação recomenda gravar esse id com índice único antes de processar. Para a mensagem em si existem dois ids: message.id (id interno da Zernio) e message.platformMessageId (o wamid da Meta, que serve como índice único na tabela de mensagens e no replyTo). Um status (delivered/read) chega com um id de evento novo, mas aponta para a mesma mensagem, por isso o status deve ser ligado pelo message.id ou pelo platformMessageId. Ordenação: message.sentAt. Contato: message.sender.id, que no WhatsApp é o telefone sem "+" quando disponível e, se não, o businessScopedUserId (BSUID, id do usuário por empresa que a Meta criou junto com os usernames). Também vêm sender.phoneNumber (E.164, pode faltar), sender.businessScopedUserId (identificador preferido quando presente), sender.parentBusinessScopedUserId, sender.whatsappUsername, sender.name, sender.contactId e, na conversa, conversation.participantId/participantName. Não há "LID" (identificador anônimo das APIs não oficiais): o equivalente aqui é o BSUID. Quando o usuário troca de número ou de BSUID, chega o evento whatsapp.contact.identity_changed com os objetos previous e current, para reindexar o contato. Conexão: account.accountId (mais account.profileId) em cada webhook.

### Recebimento (webhook)

**Configuração.** Por API: POST https://zernio.com/api/v1/webhooks/settings com {name, url, secret, events:[...]}. Cada usuário pode ter até 50 endpoints. Um webhook pode receber todas as contas/números do usuário: a separação é feita por account.accountId no payload. Teste com POST /v1/webhooks/test {webhookId} (evento webhook.test). Prazo de resposta: devolver 2xx em até 5 s (a recomendação oficial é gravar, responder e processar depois). São até 7 tentativas com espera exponencial (10 s, 1m40, 16m40, 2h46, 24 h, 24 h) e depois o evento vai para a fila de mortos (dead-letter), de onde pode ser reenviado pelo endpoint de redelivery. O endpoint é desativado após 3 dias sem nenhum sucesso, somados a 20 falhas terminais seguidas ou a 3 dias de falha contínua; para reativar, isActive: true.

**Validação de origem.** Header X-Zernio-Signature (o alias legado X-Late-Signature traz o mesmo valor) = HMAC-SHA256 do corpo BRUTO da requisição, usando o secret que cadastramos, em hexadecimal minúsculo. É preciso ler o corpo como texto antes do JSON.parse, calcular e comparar; se não bater, rejeitar. A documentação compara as strings diretamente; o recomendado é usar comparação em tempo constante (timingSafeEqual). Não há timestamp assinado, então a proteção contra reenvio malicioso fica por conta da deduplicação pelo id do evento. Outros headers: User-Agent: Zernio-Webhooks/1.0 e X-Zernio-Event.

**Eventos.**

- message.received (mensagem recebida; metadata traz quick reply, interactiveType/interactiveId, flowResponseData, order, referral e standby:true quando outro app controla a conversa)
- message.sent (mensagem enviada por qualquer origem; message.sentVia = human/api/broadcast/sequence/workflow/...; WhatsApp inclui pricing e billingConversation)
- message.delivered, message.read, message.failed (com error.code da Cloud API, ex. 131026), message.played (citado na página de inbox)
- message.edited, message.deleted, reaction.received, referral.received, conversation.started, conversation.control_changed
- whatsapp.contact.identity_changed (troca de número ou de BSUID)
- whatsapp.template.status_updated, whatsapp.template.category_updated
- whatsapp.account.status_updated, whatsapp.account.quality_updated, whatsapp.account.name_status_updated, whatsapp.account.alert_received, whatsapp.automatic_event
- whatsapp.number.* (ciclo de vida de número comprado na Zernio: kyc_submitted, activated, declined, suspended, released etc.)
- account.connected, account.disconnected
- webhook.test

**Exemplo de mensagem de texto recebida.**

```
Montado por mim a partir dos campos documentados (a documentação NÃO publica um exemplo JSON completo de message.received; os valores são ilustrativos):
{
  "id": "<uuid do evento>",
  "event": "message.received",
  "timestamp": "2026-10-28T13:00:00Z",
  "profiles": [{"id": "<profileId>", "externalId": null}],
  "account": {"accountId": "<accountId>", "profileId": "<profileId>"},
  "conversation": {"id": "<conversationId>", "participantId": "5511999998888", "participantName": "Ana"},
  "message": {
    "id": "<id interno>",
    "conversationId": "<conversationId>",
    "platform": "whatsapp",
    "platformMessageId": "wamid....",
    "direction": "incoming",
    "text": "Oi, quero saber o preço",
    "attachments": [],
    "sender": {"id": "5511999998888", "phoneNumber": "+5511999998888", "businessScopedUserId": "...", "name": "Ana", "contactId": "..."},
    "sentAt": "2026-10-28T12:59:58Z",
    "isRead": false
  }
}
```

**Mídia recebida.** A mídia vem em message.attachments[], cada item com type, mimeType, url e payload. payload.id é o mediaId; payload.voice indica nota de voz. ATENÇÃO: no WhatsApp a url NÃO é link público. Ela aponta para GET https://zernio.com/api/v1/whatsapp/media/{mediaId}?accountId=..., que exige Authorization: Bearer <API key> (sem o header, 401) e devolve o binário (application/octet-stream). A mídia fica guardada na Meta, não na Zernio, por cerca de 7 dias, e às vezes a Meta descarta antes. Depois disso o endpoint responde 400 de forma permanente. Recomendação oficial: baixar os bytes assim que chegar o message.received e guardar no nosso storage (Supabase Storage).

**Status de entrega e leitura.** Os status chegam como eventos separados: message.delivered, message.read, message.played (citado na página de inbox, sem descrição) e message.failed. Cada um traz o mesmo objeto message (com id e platformMessageId), mais statusAt (quando a plataforma informou o status), conversation, account e, no WhatsApp, pricing {billable, pricingModel, category, type} e billingConversation {id, expiresAt, originType}, que podem vir null. message.failed traz error {code, title, message} com o código da Cloud API. Existe também message.sent, que confirma o envio e chega até para mensagens mandadas por fora (sentVia=human, por exemplo pelo app). Isso serve para detectar quando um humano assumiu a conversa.

### Envio

**Autenticação.** Authorization: Bearer sk_... (API key da conta). Base: https://zernio.com/api/v1 (os caminhos /api/v1 antigos da getlate.dev continuam funcionando). Header opcional Idempotency-Key (até 255 caracteres, guardado por 24 h; mesma chave com corpo diferente dá 422; requisição em andamento com a mesma chave dá 409).

**Endpoints.**

- Responder numa conversa: POST /v1/inbox/conversations/{conversationId}/messages. Corpo: {accountId, message (texto, menos de 10.000 caracteres), attachmentUrl, attachmentType: image|video|audio|file, attachmentName, voiceNote: true, replyTo: wamid, buttons (até 3, title+payload), quickReplies, interactive {...}, template {...}, location, contacts, linkPreview, category}. Resposta: data.messageId, data.messageIds[], data.attachments[], data.partialFailure
- Abrir conversa nova (contato que ainda não escreveu): POST /v1/inbox/conversations com {accountId, participantId: telefone só com dígitos e DDI, sem +, templateName, templateLanguage, templateParams: [lista simples na ordem das variáveis]}. Resposta 201: data.messageId, data.conversationId, data.participantId
- Template numa conversa existente: mesmo POST .../messages com {accountId, template: {elements: [{name, language, components: [{type: body, parameters: [{type: text, text}]}]}]}} e, se precisar, templateButtonParams, headerMedia e headerLocation
- Mensagem interativa (botões, lista, CTA URL, Flow, produto): campo interactive no mesmo POST .../messages (exige a janela de 24 h aberta)
- Listar mensagens: GET /v1/inbox/conversations/{conversationId}/messages; editar: PATCH .../messages/{messageId}; apagar: DELETE .../messages/{messageId}
- Indicador de digitando: POST /v1/inbox/conversations/{conversationId}/typing (corpo não detalhado)
- Passar o controle da conversa: POST /v1/inbox/conversations/{conversationId}/thread-control
- Templates: GET/POST /v1/whatsapp/templates, GET /v1/whatsapp/templates/{templateName}
- Broadcast em massa: POST /v1/broadcasts
- Baixar mídia recebida: GET /v1/whatsapp/media/{mediaId}?accountId=...
- Conexão do número: GET /v1/connect/whatsapp?profileId=...&redirect_url=...&onboarding=api devolve authUrl (Embedded Signup da Meta); alternativas: POST /v1/connect/whatsapp/credentials, POST /v1/connect/whatsapp/embedded-signup, GET/POST /v1/connect/whatsapp/select-phone-number, POST /v1/accounts/{accountId}/whatsapp/register, POST /v1/accounts/{accountId}/whatsapp/request-code e verify-code
- Webhooks: POST /v1/webhooks/settings, POST /v1/webhooks/test, DELETE para apagar a configuração

**Mídia enviada.** Mídia por URL pública (attachmentUrl, sem autenticação, devolvendo o arquivo e não uma página HTML; se a Meta não consegue baixar, erro 131052) ou por upload binário em multipart/form-data. Tipos: image (JPEG, PNG, até 5 MB), video (MP4, 3GPP, H.264+AAC, até 16 MB), audio (MP3, OGG/Opus, AMR, AAC, até 16 MB), file/documento (PDF, DOC(X), XLS(X), PPT(X), TXT, até 100 MB, nome via attachmentName). Nota de voz: voiceNote: true com .ogg Opus mono. Áudio não pode ir junto com botões. Sticker: não confirmado. Legenda: o texto vai em message no mesmo envio, mas não está confirmado se vira caption ou mensagem separada; o retorno messageIds[] e partialFailure.part='text' sugerem que pode virar duas mensagens.

**Regras e limites.** Janela de 24 h: mensagem livre só até 24 h depois da última mensagem do cliente. Fora dela, só template aprovado ou mensagem de utilidade com category (Direct Send); erro 131047 se a janela fechou. Para um mesmo destinatário, cerca de 10 mensagens por minuto (acima disso, erro 131056); isso importa para o batch de respostas da IA. Número novo começa no limite da Meta de 250 contatos únicos por dia e sobe com qualidade e uso. No modo coexistência (o número continua no app WhatsApp Business), o teto é 20 mensagens por segundo, sem grupos e sem chamadas; com onboarding=api isso não acontece. Sandbox: 1 telefone de teste, 50 mensagens por dia e 1 template. 200 quer dizer aceito, não entregue: a entrega chega por webhook. Em erro ambíguo (5xx ou timeout), listar as mensagens da conversa antes de reenviar, para não duplicar. Rate limit geral da API (requisições por minuto): não confirmado.

### Diferenças importantes

- É a API oficial (Cloud API) com uma camada da Zernio por cima. Valem as regras da Meta (janela de 24 h, templates aprovados, tiers, qualidade), mas os payloads e endpoints são da Zernio, não os da Meta. O webhook da Meta não chega até nós: chega o JSON normalizado da Zernio.
- O envio é por conversationId, não por telefone. Para responder, usamos conversation.id do webhook; para iniciar contato, POST /v1/inbox/conversations com template. Por isso é preciso guardar o conversationId da Zernio no contato/conversa do nosso banco.
- A URL da mídia recebida NÃO é pública: exige Bearer e expira (cerca de 7 dias na Meta). O webhook precisa baixar e guardar no Storage logo na entrada.
- A validação é por HMAC-SHA256 com um segredo escolhido por nós, ao contrário da Meta direta, que usa o app secret e o header X-Hub-Signature-256.
- A deduplicação tem dois níveis: o id do evento (retentativas) e o platformMessageId/wamid (a mensagem).
- O contato pode vir sem telefone, só com o BSUID (businessScopedUserId), por causa dos usernames do WhatsApp. O modelo de contato precisa aceitar telefone OU BSUID, e tratar o evento whatsapp.contact.identity_changed.
- message.sent mostra mensagens enviadas fora da nossa API (sentVia=human), o que ajuda a pausar a IA quando um humano responde pelo app (no modo coexistência).
- O mesmo formato de inbox serve para Instagram, Messenger, Telegram etc. O nosso receptor da Zernio poderia, no futuro, cobrir outros canais sem mudar o formato.
- Um webhook só pode atender várias conexões, separadas por account.accountId. Não é preciso uma URL por número.
- Retentativas por até cerca de 51 h e fila de mortos com reenvio: a Zernio guarda o evento se a nossa função cair, coisa que a Cloud API direta não oferece do mesmo jeito.
- Há um limite de cerca de 10 mensagens por minuto por destinatário: o envio da fila precisa respeitar isso, sobretudo ao quebrar uma resposta da IA em várias mensagens.

### Custo

Segundo a página de preços da Zernio, consultada em 28/10/2026, a cobrança é por uso, sem planos. Contas conectadas: as 2 primeiras são grátis; da 3ª à 10ª, US$ 6/mês cada; da 11ª à 100ª, US$ 3/mês cada; da 101ª em diante, US$ 1/mês cada. Número comprado na Zernio: a partir de US$ 3/mês, conforme o país (a página de WhatsApp cita US$ 4 a 5 para o Brasil). Mensagens de inbox: 10.000 enviadas por mês grátis e depois US$ 1 a cada 10.000; as recebidas são grátis. Sem cartão cadastrado, o envio para em 10.000 até o mês seguinte. Não está claro se as mensagens de WhatsApp entram nessa franquia. Taxas da Meta: os templates (marketing, utilidade, autenticação) são cobrados pela Meta direto na WABA, sem acréscimo da Zernio. Pela página da Zernio, as mensagens de serviço (dentro da janela de 24 h) eram grátis até 30/09/2026 e, desde 01/10/2026, a Meta cobra pela tarifa de utilidade depois de 1.000 grátis por número por mês. Isso não foi conferido na documentação da Meta. Chamadas de saída: tarifa por minuto da Zernio mais a da Meta. Uma conexão sem forma de pagamento pode retornar 402.

### Incertezas da pesquisa

- Se a Zernio é BSP ou Tech Provider oficial da Meta: só aparece o selo 'Meta Business Partners'. A resposta da FAQ 'Does Zernio use the official WhatsApp Business API?' não carregou. O uso da Cloud API e do Embedded Signup está confirmado na documentação.
- Não existe na documentação um exemplo JSON completo de message.received nem de delivered/read: os schemas InboxWebhookMessage/Conversation/Account não carregaram expandidos. O exemplo deste relatório foi montado a partir dos campos descritos. Os campos de conversation além de id, participantId, participantName e participantUsername não foram confirmados.
- Rate limit geral da API (requisições por minuto ou segundo): não confirmado.
- Se as mensagens de WhatsApp contam na franquia de 10.000 do inbox, ou se só pagam as taxas da Meta: ambíguo entre a página de preços e a de WhatsApp. A afirmação de que a Meta cobra mensagens de serviço desde 01/10/2026 vem da Zernio e não foi conferida na Meta.
- Se phoneNumberId e wabaId da Meta aparecem em algum endpoint, como GET /v1/accounts: não confirmado.
- Se um texto em message junto com attachmentUrl vira legenda da mídia ou uma mensagem separada: não confirmado.
- Payload e semântica de message.played (provavelmente áudio ouvido) e do endpoint de digitação: não detalhados.
- Se o erro 409 recipient_must_message_first vale para o WhatsApp ou só para o iMessage: a referência não deixa claro.
- A página de rebrand (Late para Zernio) foi vista só pelo resumo da busca, sem abrir a página.

### Fontes

- [Zernio - WhatsApp (página do produto)](https://zernio.com/whatsapp)
- [Zernio - Pricing](https://zernio.com/pricing)
- [Zernio - WhatsApp Business API (landing com FAQ)](https://zernio.com/whatsapp-business-api)
- [Zernio Docs - Webhooks (criação, eventos, assinatura, retentativas, deduplicação)](https://docs.zernio.com/webhooks)
- [Zernio Docs - Webhooks de Inbox (campos de message, sender, status)](https://docs.zernio.com/webhooks/inbox.mdx)
- [Zernio Docs - Webhooks WhatsApp (identity_changed, account, template)](https://docs.zernio.com/webhooks/whatsapp)
- [Zernio Docs - Plataforma WhatsApp (conexão, endpoints, limites)](https://docs.zernio.com/platforms/whatsapp)
- [Zernio Docs - WhatsApp Inbox (templates, interativos, anexos, janela 24 h)](https://docs.zernio.com/platforms/whatsapp/inbox)
- [Zernio Docs - WhatsApp Media & limits (formatos, tamanhos, códigos de erro)](https://docs.zernio.com/platforms/whatsapp/reference)
- [Zernio Docs - Send inbox message (referência do endpoint)](https://docs.zernio.com/messages/send-inbox-message)
- [Zernio Docs - Download WhatsApp media](https://docs.zernio.com/whatsapp/get-whatsapp-media)
- [Zernio Docs - Quickstart (formato da chave, base URL, sandbox)](https://docs.zernio.com/quickstart)
- [Zernio - Rebrand (Late para Zernio), visto só pelo resumo da busca](https://my.zernio.com/rebrand)
- [Product Hunt - Zernio WhatsApp API (lançamento em junho de 2026)](https://www.producthunt.com/p/zernio/zernio-whatsapp-api) (não oficial)
- [EveryDev - Zernio (lista como Meta Business Partner)](https://www.everydev.ai/tools/zernio) (não oficial)

### Conferência

**Veredito.** A pesquisa é confiável no geral: conferi na documentação oficial a assinatura HMAC, a deduplicação, as retentativas, o download de mídia, os ids, os endpoints de envio, os limites de mídia e os preços, e eles batem. Há um erro que muda o desenho (detectar humano pelo app com sentVia=human; o certo é source=whatsapp_business_app). Outras quatro afirmações estavam incompletas ou foram dadas como "não confirmado" quando a documentação responde.

**Corrigido pela conferência** (vale sobre o texto da pesquisa):

- **Pesquisa dizia:** message.sent chega para mensagens mandadas por fora com sentVia=human (por exemplo, pelo app), e isso serve para pausar a IA quando um humano responde pelo app no modo coexistência.
  **Correção:** Mensagem enviada pelo app WhatsApp Business no celular (coexistência) chega em message.sent com o campo source = "whatsapp_business_app", e o sentVia vem null. A documentação diz que null quer dizer origem desconhecida, nunca "humano". O sentVia indica de qual parte da Zernio a mensagem saiu (human, api, broadcast, sequence, workflow, comment_automation, bulk-api), então human seria alguém respondendo pelo inbox da própria Zernio. Para pausar a IA quando um humano responde pelo celular, o certo é olhar source=whatsapp_business_app. O source existe só no WhatsApp e tem os valores whatsapp_business_app, cloud_api e meta_business_agent.
  **Fonte:** https://docs.zernio.com/webhooks/inbox.mdx
- **Pesquisa dizia:** Template numa conversa existente vai no POST /v1/inbox/conversations/{conversationId}/messages com template.elements e, se precisar, templateButtonParams, headerMedia e headerLocation.
  **Correção:** templateButtonParams (até 10), headerMedia (exatamente um entre link e id), headerLocation e templateCards são campos do POST /v1/inbox/conversations, o endpoint que abre conversa. A referência do POST .../messages não traz esses campos: lá a mídia do cabeçalho vai dentro de template.components, e o template é template.elements com um único item {name, language, components}.
  **Fonte:** https://docs.zernio.com/messages/create-inbox-conversation ; https://docs.zernio.com/messages/send-inbox-message
- **Pesquisa dizia:** Rate limit geral da API (requisições por minuto): não confirmado.
  **Correção:** Está documentado. Janela de 1 minuto: 60 requisições por minuto com 0 a 2 contas conectadas (faixa grátis), 600 com 3 a 2.000 contas e 1.200 acima de 2.001. O limite é por time, não por chave. As respostas trazem os headers X-RateLimit-Limit, X-RateLimit-Remaining e X-RateLimit-Reset; o 429 vem com Retry-After (em segundos) e corpo {error, details:{currentCount, limit, retryAfterSeconds}}, sem campo code. A documentação manda ler os headers, porque o limite da conta pode ser maior que o da tabela.
  **Fonte:** https://docs.zernio.com/rate-limits
- **Pesquisa dizia:** Não está claro se as mensagens de WhatsApp entram na franquia de 10.000 mensagens de inbox.
  **Correção:** A página de preços diz que o WhatsApp conta na mesma franquia de 10.000 mensagens enviadas por mês (somando todas as contas), junto com Instagram, Facebook, Telegram, Slack e Bluesky. Depois dela, US$ 1 a cada 10.000. As taxas da Meta são cobradas à parte, direto na WABA (a conta do WhatsApp Business na Meta).
  **Fonte:** https://zernio.com/pricing
- **Pesquisa dizia:** Indicador de digitando: POST /v1/inbox/conversations/{conversationId}/typing (corpo não detalhado).
  **Correção:** O corpo é {accountId}. No WhatsApp, mostra "digitando..." por até 25 s, exige uma mensagem recebida recente na conversa e, como efeito colateral, marca essa mensagem como lida (o visto azul). O endpoint sempre devolve 200: o que diz se o indicador saiu de fato é o campo success.
  **Fonte:** https://docs.zernio.com/messages/send-typing-indicator
- **Pesquisa dizia:** webhookId (_id) é o id usado para atualizar e reativar o webhook; webhooks se gerenciam por POST /v1/webhooks/settings, POST /v1/webhooks/test e DELETE.
  **Correção:** A atualização (e a reativação com isActive: true) é feita por PUT /v1/webhooks/settings com o campo webhookId; _id é um apelido obsoleto, ainda aceito. O PUT também aceita name (1 a 50 caracteres), url, secret, events, customHeaders, disabledResourceGroups e as listas de liberação profileIds e accountIds (lista vazia libera todos).
  **Fonte:** https://docs.zernio.com/webhooks/update-webhook-settings

**Não confirmado:**

- Se a Zernio é BSP (provedor oficial de soluções de negócio) ou Tech Provider da Meta: o site e a landing mostram só o selo "Meta Business Partners", e a resposta da FAQ "Does Zernio use the official WhatsApp Business API?" não aparece no conteúdo público. O uso do Embedded Signup e da Cloud API está confirmado na documentação de plataforma.
- Caminho exato do endpoint de troca de controle da conversa (a pesquisa citou POST .../thread-control): a documentação só remete a "Change who answers a conversation", com action "release" ou "take", sem mostrar o caminho. Também diz que enviar qualquer mensagem tira o controle do agente.
- message.played: aparece só na lista de valores do campo event na página de webhooks de inbox. Não está entre os eventos que se assinam em /webhooks, e a página de inbox do WhatsApp diz que ele não está na lista de webhooks. Não há descrição nem campos.
- Erro 402 por falta de forma de pagamento na conexão do WhatsApp: a referência de envio documenta 402 só para e-mail (conta Gmail sem cartão), e a página de preços não fala em 402.
- Que a Meta cobra as mensagens de serviço pela tarifa de utilidade: a documentação da Meta confirma que voltou a cobrar por mensagem desde 01/10/2026, com 1.000 mensagens de serviço entregues grátis por número por mês (sem acumular para o mês seguinte). Mas ela remete à tabela de tarifas de serviço e não diz que a tarifa é igual à de utilidade.
- "Um número só fica ativo em um perfil": a documentação diz isso só para número comprado na Zernio (só conecta no perfil para o qual foi comprado). Para número próprio, nada foi dito.
- Se o reenvio (POST /v1/webhooks/logs/redeliver) recalcula o header X-Zernio-Signature: a documentação só diz que o corpo vai igual, byte a byte, e com o mesmo id de evento.
- Nomes exatos dos campos de previous e current em whatsapp.contact.identity_changed: a página só diz que eles trazem telefone, BSUID, BSUID pai e username. Confirmados: reason (user_changed_number, user_changed_user_id, user_identity_changed, user_id_update), contactId, conversationId e changedAt. A Zernio já liga a conversa e o contato ao novo id antes de mandar o evento.
- Schema completo de conversation e account nos webhooks de inbox (InboxWebhookConversation, InboxWebhookAccount): não aparece expandido. O exemplo de payload da pesquisa continua sendo uma montagem, não um exemplo oficial.
- Data de lançamento da WhatsApp API (junho de 2026): só aparece no Product Hunt (fonte não oficial).
- Se a resposta do PUT ou do POST de webhook devolve o secret em texto puro ou mascarado: o exemplo mostra um campo secret, sem dizer qual dos dois.

**Lacunas que importam para o desenho:**

- Ligar o envio ao status: a resposta do envio traz data.messageId (id interno da Zernio), data.messageIds[] e data.attachments[], mas não traz o platformMessageId (o wamid, id da mensagem na Meta). Para atualizar a fila de envio com delivered, read e failed, o campo a guardar é o messageId (e todos os messageIds, porque texto mais anexo pode virar mais de uma mensagem) e o casamento é com message.id do evento de status. A documentação não diz isso de forma explícita: precisa ser conferido no primeiro teste.
- Idempotência na função de envio: a resposta só fica guardada sob a Idempotency-Key quando é 2xx; em erro a chave é liberada. Se a requisição cair no meio (por exemplo, timeout da nossa função), a chave pode ficar "em andamento" e devolver 409 até expirar (24 h). Em falha ambígua (5xx ou timeout), a documentação manda listar as mensagens da conversa antes de reenviar e avisa que uma lista vazia não prova que nada saiu.
- Rate limit da faixa grátis (até 2 contas): 60 requisições por minuto para o time inteiro, somando envios, downloads de mídia, digitando e listagens. Com mídia recebida (um download por anexo) e respostas quebradas em várias mensagens, dá para estourar. A fila precisa ler X-RateLimit-Remaining e Retry-After, além de respeitar cerca de 10 mensagens por minuto por destinatário (erro 131056).
- Prazo de 5 s do webhook contra o download da mídia: o webhook tem de responder 2xx em até 5 s, mas a mídia expira na Meta (cerca de 7 dias, às vezes antes; depois disso, 400 permanente). O desenho precisa gravar o evento, responder e baixar logo em seguida, fora da resposta. O id da mídia vem em attachments[].payload.id.
- Tipos de anexo recebidos: image, video, file, sticker, audio e share (unsupported_type só no Instagram e no Facebook). A tabela de mensagens precisa aceitar sticker e share, e não só os quatro tipos de envio. Notas de voz vêm com payload.voice=true.
- Envio de mídia: o nome do campo de arquivo no multipart/form-data não está documentado, e não se sabe se o texto em message junto com o anexo vira legenda ou mensagem separada. attachmentName só vale para file por URL (é ignorado em upload binário). Não há envio de sticker no WhatsApp (o campo sticker é só do Instagram). Áudio com botões dá 400; imagem, vídeo ou arquivo com botões vira o cabeçalho de uma única mensagem interativa.
- Digitando marca como lida: usar o indicador de digitando antes da resposta da IA manda o visto azul na hora. Se a SDR não deve mostrar "lido" antes de responder, isso é uma decisão de produto.
- Handover da Meta: mensagem recebida com metadata.standby=true quer dizer que outro app (por exemplo, o Meta Business Agent) controla a conversa. A IA deve ignorá-la, porque responder toma o controle de volta. O evento conversation.control_changed traz control.owner (app, ai_agent ou other), previousOwner, ownerAppId e changedAt.
- Segurança extra do webhook: dá para filtrar por accountIds e profileIds e mandar customHeaders (por exemplo, um token fixo como segunda checagem, além do HMAC). A assinatura não tem timestamp, então a proteção contra reenvio malicioso é o índice único no id do evento. A documentação compara a assinatura com !== (o recomendado é comparação em tempo constante). Existem chaves restritas com prefixo zrk_ para limitar o acesso.
- Recuperação: GET /v1/webhooks/logs guarda as entregas por 30 dias, e POST /v1/webhooks/logs/redeliver {webhookId, eventId} reenvia qualquer entrega dentro dessa janela, não só as da fila de mortos (depois disso, 422). Útil para reprocessar se a nossa função cair por mais de 51 h.
- Contato: sender.businessScopedUserId (BSUID, id do usuário por empresa, que a Meta vem liberando desde abril de 2026) é a identidade recomendada; o phoneNumber pode faltar para quem usa username, e o whatsappUsername não é estável. O modelo de contato deve ter um índice único pelo BSUID quando ele existir e pelo telefone como alternativa.
- Ordenação: sentAt é a chave cronológica. Em empate, a documentação manda buscar as mensagens com sortOrder=desc. O timestamp do envelope é a hora em que o evento foi gerado e não serve para ordenar.
- Custo que pode parar a SDR: pela documentação da Meta, sem forma de pagamento na WABA, a Meta entrega mensagens de serviço só dentro das 1.000 grátis por número por mês e depois para. Do lado da Zernio, sem cartão, o envio para ao chegar em 10.000 mensagens no mês. Número brasileiro comprado na Zernio: US$ 5/mês em estoque, ou celular em pré-pedido por US$ 8/mês, com KYC (verificação de identidade) e prazo de 2 a 4 semanas, sem garantia.
- Domínio legado: getlate.dev redireciona de forma permanente para zernio.com, e as chaves sk_ antigas continuam valendo. Mesmo assim, as chamadas devem apontar direto para https://zernio.com/api/v1, porque um redirect pode transformar um POST em GET em alguns clientes HTTP.
- Ids da Meta (phoneNumberId e wabaId) não aparecem em nenhuma página lida: a ligação com a conexão é só pelo accountId (e o profileId). Não está documentado se o histórico importado ao conectar em coexistência dispara message.received (ele é gravado como já lido), então a deduplicação pelo platformMessageId tem de cobrir esse caso. Grupos não aparecem na documentação de inbox, e a coexistência desativa a API de grupos.

---

## 3. Conector WhatsApp Business do Lovable

_Conector WhatsApp Business do Lovable (app + chat connector)_

### Resumo

Existe um conector oficial "WhatsApp Business" do próprio Lovable. Ele é do tipo "app + chat": a mesma conexão serve ao chat do editor e ao app publicado em tempo de execução. Funciona sobre a API oficial da Meta (WhatsApp Cloud API). A conexão é feita pelo Embedded Signup da Meta, a janela de cadastro guiada, sem precisar criar app de desenvolvedor nem pegar token. A Meta cobra o uso direto, sem passar pelos créditos do Lovable. Quem mantém é o Lovable. Os docs não dizem se o Lovable é "Tech Provider" registrado na Meta ou se usa um parceiro (BSP); pelos sinais (Embedded Signup, menções à "Cloud API", cobrança direta da Meta), o mais provável é que o próprio Lovable seja o provedor técnico, mas isso não está confirmado. Importante: isto NÃO é um chat connector (MCP). O WhatsApp não está na lista de chat connectors, e chat connectors não chegam ao app publicado.

### Credenciais e ids

| Nome | O que é | Onde obter | Segredo? |
|---|---|---|---|
| LOVABLE_API_KEY | Segredo gerenciado do projeto que o identifica junto aos serviços do Lovable (conectores app + chat e Lovable AI). Pelo README do pacote @lovable.dev/webhooks-js, é também o segredo usado para verificar a assinatura dos webhooks que o Lovable envia ao app. Não está confirmado que o webhook do WhatsApp use o mesmo esquema. | Criado e gerenciado automaticamente pelo Lovable Cloud nos segredos do projeto. Pode ser rotacionado; a chave antiga pode valer por até 1 hora. | sim |
| Chave da conexão (connection key opaca) | Segundo segredo do projeto que representa a conexão no gateway de conectores. Os segredos da Meta não ficam no projeto. O nome exato da variável (algo como WHATSAPP_..._API_KEY) não está confirmado nos docs públicos. | Criada pelo Lovable quando a conexão WhatsApp Business é vinculada ao projeto. | sim |
| Token/credenciais da Meta (access token, app secret) | Ficam guardados criptografados no gateway do Lovable e não aparecem no projeto. Não dá para lê-los de volta, nem admin nem o Lovable. | Não se obtém. Ficam com o Lovable depois do Embedded Signup. | sim |
| Conexão WhatsApp Business (1 conta de negócio + 1 número) | Cada conexão representa uma conta WhatsApp Business e um número de telefone. Cada projeto só pode usar uma conexão WhatsApp. Os docs não expõem phone_number_id nem WABA id ao app. | Página Connectors do workspace Lovable > WhatsApp Business > Connect (Embedded Signup da Meta). | não |
| Projeto de 'Incoming messages' | Configuração da conexão que define o ÚNICO projeto que recebe mensagens e status. Por padrão é o primeiro projeto vinculado; a seleção se apaga quando esse projeto é desvinculado. | Configuração da conexão no Lovable, em 'Incoming messages'. | não |

### Identificadores

Não confirmado em doc oficial. Os docs não mostram o formato do payload nem os ids. Indício não oficial (um PR de um repositório público no GitHub, hoje inacessível, conhecido só pelo resumo da busca): o receptor precisou aceitar dois formatos, um "envelope normalizado do conector" do Lovable e o payload cru da Meta (entry[].changes[].value). Se for o formato da Meta, o id da mensagem para não duplicar seria o wamid (messages[].id), o contato seria wa_id/from (telefone só com dígitos) e a conexão seria metadata.phone_number_id. O mesmo PR menciona filtrar "echoes" (mensagens enviadas pelo próprio número) para não tratá-las como mensagens do cliente. Para enviar, os docs oficiais pedem o número do destinatário só em dígitos, com código do país e sem o '+'. Não há id de instância exposto: a "conexão" é única por projeto.

### Recebimento (webhook)

**Configuração.** Não se configura webhook na Meta: o Lovable cuida da ligação com a Meta e repassa mensagens e atualizações de entrega para o app publicado. O projeto que recebe precisa: (1) estar selecionado em 'Incoming messages' na conexão (só um projeto por vez); (2) ter um 'message receiver', uma rota pública criada pedindo ao Lovable; (3) ser TanStack Start, porque apps antigos React + Vite precisam migrar antes; (4) estar PUBLICADO, porque receptor não publicado não recebe nada. O caminho da rota e o formato do envelope não estão nos docs públicos.

**Validação de origem.** Não confirmado para o WhatsApp especificamente. O Lovable publica o pacote oficial @lovable.dev/webhooks-js (v0.0.3, MIT, mantido por lovablelabs) para verificar webhooks do Lovable. Esquema: cabeçalhos x-lovable-signature e x-lovable-timestamp; HMAC-SHA256 sobre '<timestamp>.<corpo cru>'; assinatura no formato 'sha256=<hex minúsculo>'; tolerância padrão de 5 minutos; aceita lista de segredos para rotação. O README indica LOVABLE_API_KEY como segredo. O pacote foi feito para webhooks de e-mail (tipo EmailWebhookPayload). Que o receptor do WhatsApp use o mesmo esquema vem só de fonte não oficial (o PR do GitHub: 'o SDK de webhook do Lovable usa o segredo de webhook do projeto Lovable'). A assinatura X-Hub-Signature-256 da Meta não se aplica, porque o app não tem o app secret.

**Eventos.**

- Mensagem recebida do cliente (texto confirmado; outros tipos não documentados)
- Atualização de entrega: enviada, entregue, lida ou falhou (docs: 'Track whether messages are sent, delivered, read, or failed')
- Mensagens enviadas pelo próprio celular do número (coexistência com o app WhatsApp Business, depois do history sync), segundo o doc: 'receive messages sent from the phone'
- Sincronização de histórico de conversas e contatos (só pode ser pedida até 24 h depois de conectar o número)

**Exemplo de mensagem de texto recebida.**

```
Não confirmado: os docs não mostram o payload. Se o Lovable repassar o formato cru da Meta (indício não oficial), uma mensagem de texto seria assim: {"object":"whatsapp_business_account","entry":[{"id":"<WABA_ID>","changes":[{"field":"messages","value":{"messaging_product":"whatsapp","metadata":{"display_phone_number":"55...","phone_number_id":"<PNID>"},"contacts":[{"profile":{"name":"Fulano"},"wa_id":"5511999999999"}],"messages":[{"from":"5511999999999","id":"wamid.XXX","timestamp":"1761600000","type":"text","text":{"body":"Oi"}}]}}]}]}. O envelope normalizado do Lovable pode trazer outro formato, ainda desconhecido.
```

**Mídia recebida.** Não confirmado. A página oficial não menciona mídia (áudio, imagem, documento, vídeo); só fala de texto e templates. Na Cloud API da Meta a mídia chega como media id e precisa ser baixada com o token, mas aqui o token fica no gateway. Não está documentado se o gateway oferece rota de download nem se o Lovable já entrega a URL ou o arquivo. O título do PR não oficial ('media message persistence') sugere que é possível, mas sem detalhes.

**Status de entrega e leitura.** Confirmado que chegam ao mesmo projeto receptor: enviada, entregue, lida e falhou ('delivery updates'). O formato não está documentado. Se seguir a Meta, viria em value.statuses[] com id = wamid da mensagem enviada, status e recipient_id.

### Envio

**Autenticação.** Pelo gateway de conectores do Lovable, que faz de intermediário entre o app e a Meta, injeta as credenciais e renova token. O app se identifica com LOVABLE_API_KEY e a chave opaca da conexão. A URL do gateway (possivelmente connector-gateway.lovable.dev) e os nomes exatos dos cabeçalhos (por exemplo Authorization: Bearer LOVABLE_API_KEY + um cabeçalho da chave da conexão) NÃO aparecem nos docs públicos: não confirmado. O caminho prático é vincular a conexão num projeto de teste e ler o código que o Lovable gera.

**Endpoints.**

- Enviar texto livre: não confirmado (endpoint e corpo não publicados; passa pelo gateway do Lovable)
- Enviar template aprovado: não confirmado (idem)
- Listar, criar e apagar templates: existe como capacidade (não dá para editar template), endpoint não confirmado
- Pedir sync de histórico de conversas e contatos: existe como capacidade (até 24 h depois de conectar), endpoint não confirmado

**Mídia enviada.** Não confirmado. Os docs só citam respostas de texto livre e templates. Nada sobre enviar áudio, imagem, documento ou vídeo.

**Regras e limites.** Texto livre só dentro da janela de 24 h desde a última mensagem do cliente; fora dela, só template aprovado pela Meta. Template pertence à conta WhatsApp Business: apagar afeta todos os apps que usam. Número do destinatário só em dígitos, com DDI, sem '+'. Gateway: padrão de 1.000 requisições por minuto por conector por projeto (alguns conectores têm limite menor, e para o WhatsApp o doc não diz). Valem os limites de mensagens e a política da Meta (inclusive opt-in). Durante a revisão do nome de exibição a Meta pode limitar mensagens de teste por dia (sem número no doc). Saída do gateway pelos IPs 185.41.150.0/25 e 2a07:8241:fca::/48.

### Diferenças importantes

- Conector do chat (MCP) x conector do app: o WhatsApp Business é 'app + chat', ou seja, a mesma conexão funciona no chat do editor (o agente pode ler e agir, pedindo aprovação para enviar) E no app publicado. Chat connectors (MCP) são pessoais e não chegam ao app publicado, e o WhatsApp não está na lista deles. Então o 'conector MCP do WhatsApp' citado pelo Davi é, na prática, este conector app + chat.
- É API oficial da Meta (Cloud API) sem gerenciar app nem token da Meta: o Lovable guarda as credenciais no gateway. Para o nosso desenho, ele é mais um 'sabor' de API oficial, mas sem acesso direto aos ids e ao token da Meta.
- Recebimento vai para UM só projeto por conexão ('Incoming messages'). Não dá para mandar o mesmo número para dois projetos ao mesmo tempo. Se outro provedor (outro BSP/app) estiver no Conversation Routing da Meta, as mensagens recebidas podem ir para ele: chegam os status, mas não as mensagens.
- Cada projeto usa só uma conexão WhatsApp, e cada conexão é um único número. Não há login por usuário final (um número por conexão compartilhada). Para multi-número no mesmo projeto, este gateway não serve.
- O projeto receptor tem que ser TanStack Start e estar publicado. O webhook cai numa rota do próprio app (servidor TanStack Start), não numa edge function do Supabase. A rota pode gravar na tabela única de mensagens.
- Remix: conexões NÃO vão junto no remix; o projeto remixado começa sem conexões e é preciso vincular de novo (1 clique se a conexão já existe no workspace). Também é preciso trocar o 'Incoming messages' para o projeto novo.
- Apagar a conexão no Lovable não desregistra o número nem revoga a autorização do Lovable na Meta; isso é feito na Meta.
- Funciona em coexistência com o app WhatsApp Business (números elegíveis), com sync de histórico em até 24 h; número com PIN de verificação em duas etapas precisa desligar o PIN se nunca esteve na Cloud API.
- Quem cria a conexão depende do plano e do papel; em Business/Enterprise o admin pode deixar 'No one', o que desliga o conector.

### Custo

Mensagens: cobradas pela Meta direto na conta do negócio (preços e limites da Meta), não em créditos do Lovable. Lovable: os docs da página do WhatsApp não citam taxa do conector. De modo geral, o uso de conectores entra em 'Run credits' e consome primeiro o subsídio mensal de conector (1 crédito/mês nos planos listados) e depois os créditos gerais; a cobrança por requisição em créditos é explícita só nos conectores 'Managed by Lovable' (Perplexity, Firecrawl, Parallel). Hospedagem do receptor e banco entram no uso do Lovable Cloud (subsídio de 20 créditos/mês). Se as chamadas do WhatsApp ao gateway gastam créditos do Lovable: não confirmado.

### Incertezas da pesquisa

- URL do gateway (ex.: connector-gateway.lovable.dev), cabeçalhos e nome da variável da chave da conexão: NÃO publicados nos docs. A busca pelo hostname só devolveu páginas do Lovable, sem o texto. Não confirmado.
- Endpoints e corpo para enviar texto, template e mídia: não confirmado.
- Formato do payload que chega ao receptor (envelope normalizado do Lovable x formato cru da Meta): não confirmado. Só há o indício não oficial do PR do GitHub, que deu 404 e não pôde ser lido.
- Como o webhook do WhatsApp é assinado: o pacote oficial @lovable.dev/webhooks-js mostra o esquema x-lovable-signature/x-lovable-timestamp (HMAC-SHA256), mas foi feito para e-mail. Que valha para o WhatsApp vem só da fonte não oficial.
- Mídia (receber e enviar áudio, imagem, documento, vídeo): a página oficial não fala nada. Não confirmado se há download pelo gateway.
- Se o Lovable é Tech Provider direto na Meta ou usa um BSP parceiro: não confirmado (os sinais apontam para Tech Provider próprio).
- Limite de requisições específico do conector WhatsApp no gateway e se há custo em créditos do Lovable por chamada: não confirmado (o padrão geral é 1.000 req/min por conector por projeto).
- Não consegui buscar no repositório /work/fresh-start (sem Grep disponível). Por engano rodei um 'echo skip' no Bash, sem nenhum efeito; nada além disso foi executado.
- Recomendação para fechar as lacunas: em um projeto Lovable de TESTE, vincular a conexão e pedir ao Lovable para criar o receptor e o envio, e então ler o código gerado (rota, cabeçalhos, formato do envelope). Isso exige ação do Davi.

### Fontes

- [Connect your app to WhatsApp Business (Lovable Docs)](https://docs.lovable.dev/integrations/whatsapp)
- [App + chat connectors (Lovable Docs)](https://docs.lovable.dev/integrations/app-connectors.md)
- [Chat connectors (Lovable Docs)](https://docs.lovable.dev/integrations/chat-connectors.md)
- [Lovable connectors: introduction (Lovable Docs)](https://docs.lovable.dev/integrations/introduction.md)
- [Integration security (gateway, LOVABLE_API_KEY, IPs, limites) (Lovable Docs)](https://docs.lovable.dev/integrations/security.md)
- [Plans and credits: Connector costs (Lovable Docs)](https://docs.lovable.dev/introduction/plans-and-credits.md)
- [Connect your app to Twilio (comparação: webhook fora do gateway) (Lovable Docs)](https://docs.lovable.dev/integrations/twilio.md)
- [Connect your app to Telegram (comparação: webhook registrado pelo gateway) (Lovable Docs)](https://docs.lovable.dev/integrations/telegram.md)
- [Índice llms.txt (Lovable Docs)](https://docs.lovable.dev/llms.txt)
- [How we made Lovable apps work with the rest of your stack (blog do Lovable, 25/08/2026, Connector Gateway)](https://lovable.dev/blog/how-we-made-lovable-apps-work-with-the-rest-of-your-stack)
- [@lovable.dev/webhooks-js 0.0.3 (README e código no jsDelivr; pacote do lovablelabs)](https://cdn.jsdelivr.net/npm/@lovable.dev/webhooks-js@0.0.3/README.md)
- [@lovable.dev/webhooks-js dist/index.js (algoritmo da assinatura)](https://cdn.jsdelivr.net/npm/@lovable.dev/webhooks-js@0.0.3/dist/index.js)
- [PR 'Fix native WhatsApp receiver and media message persistence' (repo de terceiro; 404 ao abrir, conhecido só pelo resumo da busca)](https://github.com/restary259/Raneem/pull/55) (não oficial)
- [Meta: Embedded Signup (versões)](https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/versions/)

### Conferência

**Veredito.** Sim, a pesquisa é confiável no essencial. Conferi contra a doc oficial atual do Lovable e quase tudo o que ela dá como confirmado bate: só um projeto recebe, o receptor precisa ser TanStack Start e estar publicado, existe a janela de 24 h, o limite de 1.000 requisições por minuto, os IPs de saída e a regra de remix. Ela também acerta ao dizer "não confirmado" para o envelope que chega ao app, a assinatura, os endpoints e a mídia. Corrigi três pontos: o endereço do gateway aparece sim na doc oficial; a chave do contato no formato da Meta está desatualizada (BSUID); e o pacote de assinatura é genérico, não só de e-mail. Observação: o pesquisador declarou que rodou um 'echo skip' no Bash, o que vai contra os limites, mas não teve efeito.

**Corrigido pela conferência** (vale sobre o texto da pesquisa):

- **Pesquisa dizia:** A URL do gateway (possivelmente connector-gateway.lovable.dev) não aparece nos docs públicos: não confirmado.
  **Correção:** O endereço connector-gateway.lovable.dev aparece na doc oficial, em https://connector-gateway.lovable.dev/api/v1/app-users/oauth2/callback, o endereço de retorno do login dos conectores por usuário. A mesma página diz que o app manda a chave da conexão junto com o LOVABLE_API_KEY em toda requisição. Continuam não confirmados o caminho e os cabeçalhos para enviar mensagem de WhatsApp e o nome da variável da chave da conexão.
  **Fonte:** https://docs.lovable.dev/integrations/app-user-connectors.md
- **Pesquisa dizia:** Se for o formato da Meta, o contato seria wa_id/from (telefone só com dígitos), e o exemplo de payload traz só wa_id e from.
  **Correção:** Segundo a Meta, desde o início de abril de 2026 todo webhook de mensagens traz user_id com o BSUID (um id do usuário que vale só para a empresa, no formato 'BR.xxxx'). Os campos from e wa_id (telefone) podem faltar quando o usuário adotou nome de usuário; nesse caso o id vem em from_user_id. Nos status, recipient_user_id vem sempre (changelog de 04/05/2026) e recipient_id (telefone) pode faltar. Desde julho de 2026 dá para enviar para o BSUID pelo campo recipient. O exemplo da pesquisa está incompleto, e a chave estável do contato deveria ser o BSUID, com o telefone opcional.
  **Fonte:** https://developers.facebook.com/documentation/business-messaging/whatsapp/business-scoped-user-ids
- **Pesquisa dizia:** O pacote @lovable.dev/webhooks-js foi feito para webhooks de e-mail (tipo EmailWebhookPayload).
  **Correção:** O README apresenta o pacote como utilitário genérico de assinatura de webhooks para integrações do Lovable. O verifyWebhookRequest aceita qualquer formato de payload; o único tipo pronto exportado é o EmailWebhookPayload. O código também mostra que o timestamp é aceito em segundos ou em milissegundos e que a comparação inclui o prefixo 'sha256='. Que o receptor do WhatsApp use esse esquema continua não confirmado.
  **Fonte:** https://cdn.jsdelivr.net/npm/@lovable.dev/webhooks-js@0.0.3/README.md e https://cdn.jsdelivr.net/npm/@lovable.dev/webhooks-js@0.0.3/dist/index.d.ts

**Não confirmado:**

- Formato do que chega ao receptor: se é um envelope próprio do Lovable ou o payload cru da Meta. A doc oficial, o changelog (15/09/2026) e a página de marketing não mostram. O PR do GitHub citado é não oficial e está fora do ar (404).
- Como o receptor do WhatsApp valida a origem. Os cabeçalhos x-lovable-signature e x-lovable-timestamp com HMAC-SHA256 e o segredo LOVABLE_API_KEY existem no pacote oficial, mas nenhuma página oficial liga esse esquema ao WhatsApp.
- Caminho, corpo e cabeçalhos para enviar texto, template e mídia pelo gateway, e o nome da variável da chave da conexão.
- Se a resposta do envio devolve o id da mensagem na Meta (wamid). Sem ele não dá para ligar os status de entrega e leitura à mensagem enviada.
- Mídia (áudio, imagem, documento, vídeo): nenhuma fonte oficial do Lovable fala de receber nem de enviar, nem de baixar o arquivo pelo gateway.
- Que as mensagens enviadas pelo próprio celular só chegam depois da sincronização de histórico. A doc trata as duas coisas como capacidades separadas, sem essa condição.
- Que depois do remix é preciso trocar o 'Incoming messages' para o projeto novo. É uma dedução razoável: a doc diz só que o primeiro projeto vinculado é escolhido automaticamente e que a escolha se apaga quando o projeto é desvinculado.
- Se o Lovable reenvia o evento quando o receptor falha (resposta diferente de 200), se pode mandar o mesmo evento duas vezes e se mantém a ordem.
- Quem pode mudar o 'Incoming messages': a doc não diz.
- Se o conector aceita enviar para o BSUID ou só para telefone em dígitos (a doc do Lovable cita só telefone).
- Se o Lovable é Tech Provider direto na Meta ou usa um parceiro (BSP): nenhuma fonte encontrada.
- Limite de requisições específico do WhatsApp no gateway, e se as chamadas ao WhatsApp gastam créditos do Lovable. A página de marketing diz só que construir com o Lovable usa créditos e que a Meta cobra as mensagens.
- Se os status com falha trazem o detalhe do erro (errors[] da Meta) no que o Lovable repassa.

**Lacunas que importam para o desenho:**

- Não duplicar mensagens: sem saber se o Lovable reenvia eventos, a tabela única de mensagens precisa de uma regra no banco que impeça repetir a mesma mensagem (gateway + id externo, que seria o wamid). Também é preciso saber se o envio devolve esse id para ligar os status de entrega e leitura.
- Chave do contato: com o BSUID da Meta (desde abril de 2026), o telefone pode faltar no webhook. A tabela de contatos deveria guardar o id do usuário (BSUID) e o telefone como campos separados, com o telefone opcional. Falta saber se o envelope do Lovable repassa o user_id.
- Mensagens do próprio número (coexistência): elas chegam ao receptor e precisam de um campo de direção ou origem para não serem tratadas como mensagem do cliente nem dispararem a IA. Na Meta isso vem num campo separado (smb_message_echoes), não confirmado no envelope do Lovable.
- Mídia: sem documentação. O desenho precisa deixar os campos de mídia opcionais até alguém testar.
- O que guardar por conexão: o app não vê phone_number_id, id da conta nem token, e o segredo fica com o Lovable (LOVABLE_API_KEY e a chave da conexão, em variáveis de ambiente). No banco sobram rótulo, número exibido e gateway='lovable'. Um projeto só tem uma conexão WhatsApp, então este gateway não serve para vários números no mesmo projeto. Vários projetos podem enviar pela mesma conexão, mas só um recebe.
- Um número, um recebedor: o Conversation Routing da Meta (a configuração que decide qual provedor recebe as mensagens) manda as mensagens para um só provedor. O mesmo número não pode receber ao mesmo tempo pelo Lovable e por outro gateway oficial (Zernio, Cloud API direta). Os status das mensagens enviadas voltam sempre para quem enviou. O banco deveria impedir dois gateways de entrada ativos para o mesmo número.
- Templates: desde 23/09/2026 a Meta guarda templates na 'Messaging account' (a antiga conta WhatsApp Business, mesmo id). Um número pode ter várias dessas contas, uma por parceiro, e templates não passam de uma para outra. Template criado pelo Lovable não aparece para outro gateway oficial no mesmo número.
- Custo: desde 01/10/2026 a Meta voltou a cobrar mensagens de atendimento (dentro das 24 h) depois de 1.000 grátis por número por mês. Os templates utilitários dentro da janela também passaram a ser cobrados. Sem forma de pagamento cadastrada, a Meta para de entregar as mensagens de atendimento. Fonte: https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing
- Receptor no app, não no Supabase: o webhook cai numa rota do servidor TanStack Start publicado, não numa edge function. Este repositório é TanStack Start (CLAUDE.md), mas a cópia de um remix nasce sem conectores e sem publicação. A conexão, a escolha em 'Incoming messages' e a publicação precisam entrar na lista 'Depois do remix'.
- Política da Meta para IA: desde 15/01/2026 os termos proíbem assistentes de IA de uso geral na API. Fontes secundárias (não oficiais) dizem que bots de vendas e atendimento de uma empresa continuam permitidos. Não conferi o texto primário dos termos.
- Como fechar as lacunas (exige ação do Davi): num projeto Lovable de teste, vincular a conexão, pedir ao Lovable o receptor e o envio, e ler o código gerado (rota, cabeçalhos, formato do envelope, assinatura, retorno do envio, mídia).

---

## 4. Z-API

_Z-API (não oficial, via WhatsApp Web/QR code)_

### Resumo

A Z-API é um serviço brasileiro pago (z-api.io) que conecta um número comum de WhatsApp ou WhatsApp Business por QR code, no mesmo esquema do WhatsApp Web, e o expõe como API REST com webhooks. Não é a API oficial da Meta: o próprio site a apresenta como alternativa à WhatsApp Business Cloud API, sem aprovação de templates e sem cobrança por mensagem. Quem mantém é a empresa Z-API. Cada número conectado é uma "instância" com ID e token próprios, e a conta inteira tem um token de segurança extra, o Client-Token.

### Credenciais e ids

| Nome | O que é | Onde obter | Segredo? |
|---|---|---|---|
| instanceId (ID da instância) | Identifica o número/conexão. Vai no caminho da URL e também chega em todo webhook (campo instanceId). Serve para descobrir de qual conexão veio o evento. | Painel Z-API > Instâncias > editar a instância | não |
| token (token da instância) | Senha da instância, enviada no caminho da URL de toda chamada (https://api.z-api.io/instances/{instanceId}/token/{token}/...). Segundo a doc, quem tiver ID e token consegue enviar mensagens em nome do número. | Painel Z-API > Instâncias > editar a instância | sim |
| Client-Token (token de segurança da conta) | Token único da conta, enviado no header 'Client-Token' de todas as requisições. Nasce desativado. Depois de 'Activate Token', chamadas sem ele recebem erro ('null not allowed'). Vale para as chamadas que chegam à Z-API, não para os webhooks que ela envia. | Painel Z-API > aba Security (Segurança) > módulo 'Account Security Token' > 'Set Up Now' / 'Activate Token' | sim |
| connectedPhone | Número conectado à instância, que chega em cada webhook de mensagem. Vale guardar por conexão para conferência. | Payload do webhook ou status da instância | não |
| Segredo próprio na URL do webhook (recomendação nossa, não é recurso da Z-API) | Como a Z-API não assina os webhooks, um token aleatório nosso, colocado no caminho ou na query da URL cadastrada, é a forma prática de validar a origem. | Gerado por nós e guardado por conexão | sim |

### Identificadores

Mensagem: 'messageId' é o ID do WhatsApp (chega no webhook ReceivedCallback e volta na resposta do envio). O envio também retorna 'zaapId', o ID interno da Z-API, e 'id', igual ao messageId e mantido para compatibilidade com o Zapier. O webhook de status traz 'ids' como array de messageIds. O DeliveryCallback traz messageId e zaapId. Para não duplicar, use uma chave única (instanceId, messageId). Contato: 'phone' vem como número em formato DDI+DDD+número só com dígitos (ex.: 5544999999999), mas PODE vir como LID ('999999999999999@lid'). Também chegam 'chatLid'/'senderLid' (ID privado do WhatsApp, formato numero@lid) e, em grupos, 'participantPhone'/'participantLid'. A doc recomenda guardar e priorizar o @lid/chatLid como identificador mais estável. O envio aceita @lid no campo phone na maioria dos endpoints. Não dá para converter LID em número; o contrário é possível pelo endpoint get-iswhatsapp ('Número com WhatsApp?'). Grupo: phone é o ID do grupo, e isGroup=true. Conexão: instanceId.

### Recebimento (webhook)

**Configuração.** Pelo painel (Instâncias > editar) ou pela API: PUT https://api.z-api.io/instances/{instanceId}/token/{token}/update-webhook-received com corpo {"value":"https://..."} e headers Client-Token e Content-Type: application/json. Resposta: {"value":true}. Rotas irmãs para os outros webhooks: update-webhook-delivery (ao enviar), update-webhook-received-delivery (ao receber, incluindo as enviadas por mim), update-webhook-message-status (ou update-webhook-status: há divergência, ver incertezas), update-webhook-disconnected, update-webhook-connected, update-webhook-chat-presence. O 'Atualizar todos webhooks' (update-every-webhooks) recebe {"value":url, "notifySentByMe":true} e põe a mesma URL em todos. A Z-API só aceita URL HTTPS e chama o nosso endpoint com POST. Se 'Ao receber - enviadas por mim' estiver configurado, ele tem prioridade e a URL de 'Ao receber' deixa de ser usada. Para desligar, use 'Atualizar notificar enviadas por mim' (update-notify-sent-by-me).

**Validação de origem.** Não existe assinatura (HMAC) nem header de segredo documentado nos webhooks. O Client-Token e a restrição por IP valem só para as chamadas que FAZEMOS à Z-API. A doc não publica os IPs de saída dos webhooks. Formas práticas: (1) colocar um token aleatório nosso na URL do webhook, por conexão; (2) conferir que o instanceId do payload bate com a conexão daquela URL; (3) se necessário, reconsultar a Z-API antes de agir. Tudo isso é recomendação nossa, não é recurso documentado.

**Eventos.**

- ReceivedCallback: mensagem recebida, ou enviada por mim se notifySentByMe estiver ligado. Inclui texto, áudio, imagem, documento, vídeo, reação, edição (isEdit) e outros
- DeliveryCallback: resultado de um envio feito pela API. Sucesso sem o campo 'error'; falha com 'error' (ex.: 'Phone number does not exist'). A doc avisa que isso indica entrega ao WhatsApp, não ao contato
- MessageStatusCallback: mudança de status com ids[], status (SENT, RECEIVED, READ, READ_BY_ME, PLAYED), phone, momment, isGroup
- DisconnectedCallback: instância caiu ({momment, error:'Device has been disconnected', disconnected:true, instanceId})
- ConnectedCallback (ao conectar): existe página, mas o payload não foi lido nesta pesquisa
- PresenceChatCallback (status do chat/presença, digitando): existe página, mas o payload não foi lido

**Exemplo de mensagem de texto recebida.**

```
{"type":"ReceivedCallback","instanceId":"A20DA9C0183A2D35A260F53F5D2B9244","messageId":"A20DA9C0183A2D35A260F53F5D2B9244","phone":"5544999999999","senderLid":"81896604192873@lid","connectedPhone":"554499999999","fromMe":false,"momment":1632228638000,"status":"RECEIVED","chatName":"name","senderName":"name","senderPhoto":"https://","isGroup":false,"isNewsletter":false,"isEdit":false,"waitingMessage":false,"isStatusReply":false,"broadcast":false,"participantPhone":null,"participantLid":null,"text":{"message":"teste"}}
```

**Mídia recebida.** A mídia chega como URL hospedada no armazenamento da Z-API, disponível por 30 dias (é preciso baixar e guardar no nosso Storage). Áudio: audio{audioUrl, mimeType ('audio/ogg; codecs=opus'), seconds, ptt (true = mensagem de voz), viewOnce}. Imagem: image{imageUrl, thumbnailUrl, mimeType, caption, width, height, viewOnce, downloadError}. Documento: document{documentUrl, mimeType, fileName, title, pageCount}. Vídeo: video{videoUrl, mimeType, caption, seconds, viewOnce}. Mensagem enviada pelo próprio celular ou pela API (com notifySentByMe): mesmo ReceivedCallback com fromMe=true. Há também um campo 'fromApi' (true/false) nos exemplos, sem definição na doc; pelo contexto, ele separa o que saiu da API do que saiu do celular.

**Status de entrega e leitura.** Webhook de status (MessageStatusCallback) com 'ids' (array de messageId) e 'status' em SENT, RECEIVED, READ, READ_BY_ME ou PLAYED (áudio/vídeo reproduzido). A doc não define cada valor. O ReceivedCallback lista também PENDING como status possível. A falha de envio vem pelo DeliveryCallback com o campo 'error'. Para marcar como lida a mensagem do contato: endpoint 'Ler mensagem' com corpo {phone, messageId} e resposta {value:true}.

### Envio

**Autenticação.** Base https://api.z-api.io/instances/{instanceId}/token/{token}/<rota>, mais header 'Client-Token: <token da conta>' e 'Content-Type: application/json'. A doc diz para chamar sempre do servidor, nunca do frontend.

**Endpoints.**

- texto: POST /send-text com corpo {phone, message, delayMessage?(1-15s), delayTyping?(1-15s), editMessageId?, messageId? (resposta a uma mensagem: confirmado em imagem, vídeo e documento; no texto, não confirmado)}; resposta {zaapId, messageId, id}
- áudio: POST /send-audio com corpo {phone, audio (URL ou data:audio/mpeg;base64,...), delayMessage?, delayTyping? ('Gravando áudio...'), viewOnce?, async?, waveform?}
- imagem: POST /send-image com corpo {phone, image (URL ou data:image/png;base64,...), caption?, messageId?, delayMessage?, viewOnce?, editImageMessageId?}
- documento: POST /send-document/{extension} (ex.: /send-document/pdf) com corpo {phone, document (URL ou data:application/pdf;base64,...), fileName?, caption?, messageId?, delayMessage?, editDocumentMessageId?}
- vídeo: POST /send-video com corpo {phone, video (URL ou data:video/mp4;base64,...), caption?, messageId?, delayMessage?, viewOnce?, async?, editVideoMessageId?}
- vídeo circular (PTV): /send-ptv (corpo não lido nesta pesquisa)
- marcar como lida: /read-message com corpo {phone, messageId} (método não confirmado pela página; provavelmente POST)
- QR code: GET /qr-code (bytes base64 {value:'data:image/png;base64,...'} ou um objeto 'challenge' de Passkey) e /qr-code/image; alternativa por código de telefone: /phone-code/{phone}
- status da instância: GET /status; desconectar: /disconnect; reiniciar: /restart
- configurar webhooks: PUT /update-webhook-received, /update-webhook-delivery, /update-webhook-message-status, /update-webhook-disconnected, /update-webhook-connected, /update-every-webhooks, com corpo {value:url}
- verificar número e obter LID: /phone-exists/{phone} (get-iswhatsapp; caminho não confirmado)

**Mídia enviada.** Todos os tipos aceitam URL pública ou base64 em data URI com prefixo MIME (data:<mime>;base64,...). Arquivos de até 100 MB (doc do vídeo e plano Ultimate). Para vídeo, a doc recomenda H.264, porque outros codecs são convertidos e podem estourar o limite do WhatsApp. Áudio e vídeo têm 'async: true', que responde na hora e processa em segundo plano: aí o resultado real vem pelo DeliveryCallback. A doc não traz limites de formato e tamanho para áudio e documento.

**Regras e limites.** Plano sem limite de mensagens. A Z-API tem fila interna (Message Queue, com endpoints para ver, apagar e configurar a fila) e um delayMessage padrão de 1 a 3 s entre mensagens, ajustável de 1 a 15 s. Não há rate limit numérico documentado. O phone vai só com dígitos (DDI+DDD+número), ID de grupo ou @lid. Não existe janela de 24h nem template (diferente da API oficial), mas há risco de bloqueio: a doc 'Bloqueios e banimentos (2026)' diz que nenhuma prática é 100% eficaz. Os maiores fatores são muitos destinatários únicos em pouco tempo, número novo disparando em massa, conteúdo sem interação (sobretudo financeiro: boleto, PIX, cartão) e número reciclado. Também existe 'shadowban', uma restrição temporária em que os envios falham e não se consegue iniciar conversas novas; a orientação é esperar.

### Diferenças importantes

- Não oficial: conecta pelo WhatsApp Web com QR code. O número pode ser banido, e a instância cai se o celular desconectar (é preciso tratar o DisconnectedCallback e reconectar por QR).
- Webhook sem assinatura: não há HMAC nem segredo no header. A validação tem que ser feita por nós (token na URL mais checagem de instanceId).
- Credencial em 3 peças: instanceId e token por conexão, no caminho da URL, mais o Client-Token da conta inteira no header (pode ser compartilhado entre conexões da mesma conta Z-API).
- Contato pode vir como @lid no 'phone'. O identificador estável recomendado é chatLid/senderLid. A tabela de contatos precisa guardar telefone e LID separados.
- Mídia recebida vem como URL pública da Z-API, válida por 30 dias, e não como ID para baixar com token (diferente da API oficial). Dá para baixar direto, mas convém copiar para o nosso Storage.
- Envio aceita mídia por URL ou base64 em data URI. Documento leva a extensão no caminho (/send-document/pdf).
- Mensagens enviadas pelo próprio celular só chegam se 'notifySentByMe' estiver ligado (ou se a URL de 'Ao receber - enviadas por mim' estiver configurada). Chegam como ReceivedCallback com fromMe=true, o que é útil para detectar humano assumindo a conversa.
- São dois IDs no envio: zaapId (Z-API) e messageId (WhatsApp). O status de leitura usa o messageId (campo ids[]).
- Mensagens editadas chegam com isEdit=true e possivelmente o mesmo messageId (não confirmado). É preciso decidir se a deduplicação atualiza ou ignora esses casos.
- Timestamps em 'momment' (com dois m), em milissegundos. Exceção: no exemplo de DisconnectedCallback ele aparece em segundos.
- Não tem janela de 24h nem templates, e não há custo por mensagem.

### Custo

Site oficial z-api.io (consultado em 28/10/2026): Plano Ultimate a R$ 99,99 por mês por instância, ou R$ 1.079,89 por ano por instância (pagamento único, 10% de desconto). Plano Partner, para quem tem 10 ou mais instâncias, a R$ 89,99 por mês por instância (pós-pago; exemplo de 10 instâncias por R$ 899,90/mês). Teste grátis de 2 dias, sem cartão. Mensagens ilimitadas, sem custo por mensagem, anexos de até 100 MB e fila de mensagens inclusa.

### Incertezas da pesquisa

- Método HTTP e caminho exato dos endpoints: as páginas convertidas pela ferramenta não mostravam a linha 'MÉTODO URL'. A base /instances/{id}/token/{token}/send-text e o PUT /update-webhook-received foram confirmados (o PUT pelo resumo da busca, que cita a página oficial). /send-document/{extension} também foi confirmado pela busca. send-audio, send-image, send-video e read-message seguem o padrão de nomes, mas não foram vistos literalmente. Conferir na doc antes de codar.
- Rota do webhook de status: a busca citou '/update-webhook-status' em um trecho e 'update-webhook-message-status' em outro. Não confirmado qual é o correto.
- A página 'send-text' não lista 'messageId' (responder a uma mensagem) como atributo, só os envios de mídia. Não confirmado para texto.
- Significado exato de cada status (SENT, RECEIVED, READ, READ_BY_ME, PLAYED, PENDING) e do campo 'fromApi': a doc não define; o que está aqui é inferência.
- Não confirmado se mensagens enviadas pela própria API aparecem no ReceivedCallback com notifySentByMe (o exemplo com fromApi=true sugere que sim).
- A doc não informa retentativa (retry) nem timeout dos webhooks. Não confirmado se a Z-API reenvia o evento quando nosso endpoint falha; a deduplicação por messageId deve existir de qualquer forma.
- Payloads de ConnectedCallback e PresenceChatCallback não foram lidos.
- Limites de tamanho por tipo: 100 MB confirmado para vídeo e no plano; áudio, imagem e documento sem limite próprio na doc.
- IPs de saída dos webhooks da Z-API: não publicados (não confirmado).
- Preço lido no site em 28/10/2026 e sujeito a mudança. Não confirmado se há cobrança extra por instância parada.

### Fontes

- [Z-API - Ao receber (webhook on-message-received)](https://developer.z-api.io/webhooks/on-message-received.md)
- [Z-API - Exemplos de retorno do webhook Ao receber](https://developer.z-api.io/webhooks/on-message-received-examples.md)
- [Z-API - Ao receber, enviadas por mim](https://developer.z-api.io/webhooks/on-message-received-and-delivery.md)
- [Z-API - Exemplos de DeliveryCallback (Ao enviar)](https://developer.z-api.io/webhooks/on-message-send-examples.md)
- [Z-API - Status da mensagem](https://developer.z-api.io/webhooks/on-whatsapp-message-status-changes.md)
- [Z-API - Ao desconectar](https://developer.z-api.io/webhooks/on-whatsapp-disconnected.md)
- [Z-API - Atualizar todos webhooks](https://developer.z-api.io/webhooks/update-every-webhooks.md)
- [Z-API - Introdução aos webhooks](https://developer.z-api.io/en/webhooks/introduction.md)
- [Z-API - Token de segurança da conta (Client-Token)](https://developer.z-api.io/en/security/client-token)
- [Z-API - ID e Token (introdução de segurança)](https://developer.z-api.io/security/introduction.md)
- [Z-API - Restrição de chamadas por IP](https://developer.z-api.io/security/ip-block.md)
- [Z-API - API Reference introduction](https://developer.z-api.io/en/api-reference/introduction.md)
- [Z-API - Índice da API (llms)](https://developer.z-api.io/_llms/pt-br/api-reference.txt)
- [Z-API - Enviar texto](https://developer.z-api.io/message/send-text.md)
- [Z-API - Enviar áudio](https://developer.z-api.io/message/send-message-audio.md)
- [Z-API - Enviar imagem](https://developer.z-api.io/en/message/send-message-image)
- [Z-API - Enviar documento](https://developer.z-api.io/message/send-message-document.md)
- [Z-API - Enviar vídeo](https://developer.z-api.io/en/message/send-message-video)
- [Z-API - Ler mensagem](https://developer.z-api.io/en/message/read-message)
- [Z-API - QR code](https://developer.z-api.io/en/instance/qr-code.md)
- [Z-API - LID](https://developer.z-api.io/tips/lid.md)
- [Z-API - Bloqueios e banimentos (2026)](https://developer.z-api.io/en/tips/blockednumbernew.md)
- [Z-API - site e preços](https://www.z-api.io/)

### Conferência

**Veredito.** Dá para confiar na pesquisa no geral. Quase tudo bate com a documentação oficial (developer.z-api.io e v2.developer.z-api.io), inclusive o preço lido no site. Achei três pontos a corrigir: a rota do webhook de status, o significado dos status e a resposta do read-message. As lacunas que importam para receber e enviar ficaram de fora: o webhook 'Ao receber' traz eventos que não são mensagem, existem filtros de webhook, e a fila da Z-API dispara sozinha, ao reconectar, o que ficou pendente.

**Corrigido pela conferência** (vale sobre o texto da pesquisa):

- **Pesquisa dizia:** Rota do webhook de status: 'update-webhook-message-status' ou 'update-webhook-status' (há divergência, não confirmado qual é o correto).
  **Correção:** A URL completa documentada é PUT https://api.z-api.io/instances/{instanceId}/token/{token}/update-webhook-message-status, com header Client-Token e corpo {"value":"https://..."}. 'update-webhook-status' é só o rótulo da seção na página. As irmãs também usam PUT, confirmadas na v2: update-webhook-received, update-webhook-received-delivery, update-webhook-delivery, update-webhook-disconnected, update-webhook-chat-presence, update-every-webhooks e update-notify-sent-by-me (esta com corpo {"notifySentByMe":true}, que exige o webhook 'Ao receber' já configurado).
  **Fonte:** https://v2.developer.z-api.io/en/webhooks/on-whatsapp-message-status-changes ; https://v2.developer.z-api.io/en/webhooks/update-notify-sent-by-me
- **Pesquisa dizia:** A doc não define cada valor de status (SENT, RECEIVED, READ, READ_BY_ME, PLAYED). PLAYED = áudio/vídeo reproduzido.
  **Correção:** A versão v2 da página define cada valor: SENT = mensagem enviada, RECEIVED = recebida, READ = lida, READ_BY_ME = lida pelo número conectado à instância, PLAYED = mensagem de ÁUDIO reproduzida (a página não fala em vídeo). A página atual (developer.z-api.io) lista os valores sem descrição. O payload também traz instanceId e phoneDevice (0 = celular).
  **Fonte:** https://v2.developer.z-api.io/en/webhooks/on-whatsapp-message-status-changes ; https://developer.z-api.io/webhooks/on-whatsapp-message-status-changes.md
- **Pesquisa dizia:** Marcar como lida: /read-message com {phone, messageId}, resposta {value:true}, método não confirmado (provavelmente POST).
  **Correção:** O método é POST https://api.z-api.io/instances/{instanceId}/token/{token}/read-message. A resposta diverge entre as versões da doc: a v2 diz 204 sem corpo, e a página atual mostra 200 {"value":true}. O código deve aceitar 200 e 204 como sucesso. O messageId é o que veio no webhook 'Ao receber' (mensagem do contato) ou na resposta do envio (mensagem nossa).
  **Fonte:** https://v2.developer.z-api.io/en/message/read-message ; https://developer.z-api.io/en/message/read-message

**Não confirmado:**

- Retentativa e timeout dos webhooks: nenhuma página oficial fala em reenvio, prazo de resposta ou código esperado. A busca também não achou nada. Não confirmado se a Z-API reenvia quando o nosso endpoint falha.
- IPs de saída dos webhooks: não publicados. A restrição por IP (security/ip-block) vale só para as chamadas que fazemos à API.
- Assinatura ou segredo nos webhooks: nenhuma página menciona. Que o Client-Token não vale para os webhooks é inferência da pesquisa: a doc não fala nisso.
- Se mensagens enviadas PELA API chegam no ReceivedCallback com notifySentByMe: a página fala só em 'enviadas por você mesmo'. O campo 'fromApi' aparece só em exemplos (carrossel com true) e não tem definição em nenhuma tabela.
- Se a mensagem editada (isEdit=true) chega com o mesmo messageId da original: não há exemplo com isEdit=true.
- Mensagem 'aguardando' (waitingMessage=true): não confirmado se depois chega outro callback com o mesmo messageId e o conteúdo. Isso muda a regra de deduplicação (ignorar a segunda chegada pode perder o texto).
- Como chega a mensagem apagada pelo contato: não há exemplo. A introdução dos webhooks diz que o webhook de status cobre 'recebida, lida, respondida, apagada', mas a lista de status não tem valor para apagada.
- Unidade de 'momment' fora do ReceivedCallback: o exemplo do DisconnectedCallback tem 10 dígitos (segundos) e o do ConnectedCallback tem 11 (26151515154), que não é nem segundo nem milissegundo. Os exemplos não são confiáveis para isso.
- Qual versão da doc vale: developer.z-api.io (atual, sem a linha de método e URL) e v2.developer.z-api.io (com método e URL) divergem. Exemplos: send-audio tem messageId (responder) só na v2 e delayTyping ('Gravando áudio...') só na atual; send-document tem caption só na atual; o limite de 100 MB no vídeo aparece só na atual; read-message responde 200 numa e 204 na outra.
- Client-Token obrigatório ou opcional: a introdução da API Reference diz que 'todas as requisições exigem o header de segurança', e a página do Client-Token diz que ele nasce desativado e só é exigido depois de 'Activate Token'. O mais seguro é sempre enviar.
- Rota exata do endpoint de filtros de webhook: a página indica PUT, mas não mostra o caminho.
- Limites de tamanho e formato de áudio, imagem e documento: a v2 remete aos limites do WhatsApp, que 'mudam com frequência'.
- Cobrança extra por instância parada ou desconectada: o site não fala nisso.

**Lacunas que importam para o desenho:**

- Incertezas da pesquisa que a doc resolve (confirmam o palpite): (1) POST /send-text aceita 'messageId' para responder a uma mensagem, mais 'privateAnswer' (só em grupo), conforme a página reply-message da v2. (2) GET /phone-exists/{phone} responde {exists, phone, lid}, com lid null quando exists=false. (3) POST para /send-text, /send-audio, /send-image, /send-video e /send-document/{extension}. (4) GET para /qr-code, /qr-code/image, /status e /phone-code/{phone}. Fontes: v2.developer.z-api.io/en/message/reply-message, /en/contacts/get-iswhatsapp, /en/message/send-message-*, /en/instance/qrcode, /en/instance/status.
- O 'Ao receber' (ReceivedCallback) traz MUITO mais do que mensagens de conversa. Vêm eventos com campo 'notification': ligações (CALL_RECEIVED, CALL_MISSED_VOICE, CALL_MISSED_VIDEO etc.), grupo (MEMBERSHIP_APPROVAL_REQUEST, GROUP_SUSPENDED...), perfil (PROFILE_NAME_UPDATED, PROFILE_PICTURE_UPDATED), etiqueta (CHAT_LABEL_ASSOCIATION), canal e comunidade. Vêm também fixar mensagem, enquete (poll/pollVote), resposta de status (isStatusReply), lista de transmissão (broadcast), canal (isNewsletter) e mensagem aguardando. A função de entrada precisa classificar o evento e não gravar isso como mensagem do lead. Também precisa decidir o que fazer com grupo, canal e status. Fonte: developer.z-api.io/webhooks/on-message-received-examples.md
- Outros tipos de conteúdo que a tabela única precisa mapear, além de texto, áudio, imagem, documento e vídeo: sticker{mimeType, stickerUrl}, contact{displayName, vCard}, location{latitude, longitude, name, address, url, thumbnailUrl}, GIF, PTV (vídeo circular), reaction{value, time, reactionBy, referencedMessage{messageId, fromMe, phone, participant}}, respostas de botão e lista. O document.pageCount vem como string, e image.downloadError indica mídia que falhou ao baixar.
- Resposta citada (reply) na entrada: o ReceivedCallback tem 'referenceMessageId', o ID da mensagem anterior que está sendo respondida (tabela da v2). A pesquisa não citou esse campo. Na saída, 'messageId' responde nos envios de texto, imagem, vídeo, documento e PTV, e no de áudio pela v2.
- Filtros de webhook (página update-filters, método PUT): 'messageFilters' (FILTER_FROM_GROUP, FILTER_FROM_PRIVATE_CHAT, FILTER_TEXT_MESSAGE, FILTER_IMAGE_MESSAGE, FILTER_VIDEO_MESSAGE, FILTER_AUDIO_MESSAGE, FILTER_DOCUMENT_MESSAGE) e 'callbackTypeFilters' (FILTER_RECEIVED_CALLBACK, FILTER_DELIVERY_CALLBACK, FILTER_MESSAGE_STATUS_CALLBACK etc.). Eles cortam eventos em silêncio mesmo com a URL configurada. Servem para filtrar grupo na origem, e o setup da conexão deve conferi-los. Fonte: developer.z-api.io/webhooks/update-filters.md
- Fila interna da Z-API, que importa para a nossa fila de envio: com o celular fora do ar, as mensagens enviadas pela API ficam na fila da Z-API e saem AUTOMATICAMENTE ao reconectar, até 1.000 mensagens (acima disso são rejeitadas). A doc recomenda conferir as pendentes antes de reconectar, porque podem 'não fazer mais sentido'. Para uma SDR de IA, isso significa respostas velhas saindo depois de uma queda. Os endpoints de fila (get-queue, delete-queue, delete-queue-id, update-queue-settings) estão no índice, mas as rotas não foram conferidas. Fonte: developer.z-api.io/queue/introduction.md
- DeliveryCallback: sucesso e erro chegam no mesmo webhook e não há como filtrar só um deles (segundo a página de exemplos), então é preciso checar se existe o campo 'error'. Erros de shadowban documentados: 'The message was not sent due to a likely shadow ban' e 'Whatsapp rejected sending this message'. Eles devem virar falha na fila de envio e, de preferência, uma pausa de envio na conexão. Fontes: developer.z-api.io/webhooks/on-message-send-examples.md e /en/tips/blockednumbernew.md
- O MessageStatusCallback traz 'ids' como array: um único evento pode atualizar várias mensagens. Ele traz também instanceId, phoneDevice e isGroup. O status inicial (PENDING) só aparece no ReceivedCallback.
- Payloads que a pesquisa não leu: ConnectedCallback = {type:'ConnectedCallback', connected, momment, instanceId, phone}, configurado por PUT update-webhook-connected (rota vista só no resumo da busca da página oficial). PresenceChatCallback = {type, phone, status: UNAVAILABLE|AVAILABLE|COMPOSING|PAUSED|RECORDING, lastSeen, instanceId}, configurado por PUT update-webhook-chat-presence. Fontes: developer.z-api.io/en/webhooks/on-webhook-connected e v2.developer.z-api.io/en/webhooks/on-chat-presence
- Conexão e reconexão: GET /status responde {connected, error ('You are already connected.' | 'You need to restore the session.' | 'You are not connected.'), smartphoneConnected}. O WhatsApp troca o QR a cada 20 s: a doc manda chamar /qr-code a cada 10–20 s e parar depois de 3 tentativas sem leitura. Em aparelho com Passkey, a resposta vem como objeto 'challenge' e o fluxo termina num endpoint separado (o de completar o desafio).
- O nome do evento varia de grafia: a tabela da v2 diz 'ReceivedCallBack' e os exemplos dizem 'ReceivedCallback'. Compare 'type' sem diferenciar maiúscula de minúscula.
- Na resposta de envio, 'id' (igual ao messageId) aparece na página atual, mas não na v2, que mostra só zaapId e messageId. Grave o messageId como chave e o zaapId como apoio, sem depender do 'id'.
- O que guardar por conexão, além do que a pesquisa listou: se notifySentByMe está ligado, quais filtros de webhook estão ativos, o último status (connected e smartphoneConnected) e a última desconexão. O Client-Token é um só para todas as instâncias da conta: guarde-o por conta Z-API, não por número.

---

## 5. Evolution API

_Evolution API (não oficial, código aberto, auto-hospedada)_

### Resumo

A Evolution API é um servidor de código aberto (Node.js/TypeScript, licença Apache 2.0 com condições de marca) mantido pela Evolution Foundation (antes "EvolutionAPI"; o repositório e a documentação migraram para evolution-foundation e docs.evolutionfoundation.com.br). Não é da Meta: nós mesmos hospedamos (Docker + Postgres/MySQL + Redis) e ela conecta números de WhatsApp de três formas: Baileys (WhatsApp Web via QR code, não oficial), WHATSAPP-BUSINESS (faz a ponte com a Cloud API oficial da Meta) e EVOLUTION (canal genérico). A versão estável hoje é a v2.3.7 (05/12/2025); a 2.4.0 está em pré-lançamento (rc2 de 17/05/2026) e passa a exigir ativação de licença gratuita com telemetria. Existe também o Evolution Go, outra implementação em Go (biblioteca whatsmeow) com API própria, diferente da v2.

### Credenciais e ids

| Nome | O que é | Onde obter | Segredo? |
|---|---|---|---|
| URL base do servidor Evolution | Endereço do nosso servidor Evolution (ex.: https://evo.nossodominio.com). Todas as chamadas são {baseUrl}/rota/{instanceName}. | Nós definimos ao hospedar (variável SERVER_URL do .env do servidor). | não |
| apikey global (AUTHENTICATION_API_KEY) | Chave de administrador do servidor: cria, apaga e lê qualquer instância. A partir da 2.4.0 também serve como chave de licença no primeiro boot. | Definida no .env do servidor Evolution. | sim |
| instanceName | Nome da instância (conexão de um número). Vai no caminho de todas as rotas e no campo 'instance' de todo webhook. | Escolhido por nós no POST /instance/create. | não |
| token da instância (apikey por instância, campo 'hash' na resposta do create) | Chave que só dá acesso àquela instância; vai no header apikey nas chamadas de envio. É o que devemos guardar por conexão em vez da global. | Campo 'token' enviado no POST /instance/create (ou gerado e devolvido em 'hash'). | sim |
| instanceId | UUID interno da instância no banco da Evolution; aparece em data.instanceId nas mensagens. | Resposta do /instance/create (instance.instanceId) ou /instance/fetchInstances. | não |
| Segredo do nosso webhook (header customizado ou jwt_key) | Valor que a Evolution manda em cada chamada para provarmos a origem: um header fixo (ex.: x-webhook-secret) ou, se o header 'jwt_key' for configurado, um JWT HS256 em Authorization: Bearer. | Nós geramos e configuramos em webhook.headers no /webhook/set/{instance} ou no create. | sim |
| wuid / ownerJid | O número do próprio WhatsApp conectado (ex.: 5511...@s.whatsapp.net). Chega no campo 'sender' do webhook e no CONNECTION_UPDATE ao conectar. | Evento CONNECTION_UPDATE (state open) ou /instance/fetchInstances. | não |
| Token permanente da Meta (só integração WHATSAPP-BUSINESS) | Token de usuário de sistema da BM, enviado como 'token' ao criar a instância. | Meta Business Manager / Facebook Developers. | sim |
| Phone Number ID e Business ID (só WHATSAPP-BUSINESS) | 'number' = phone number id da Meta; 'businessId' = id da conta WhatsApp Business. | Painel do app no Facebook Developers. | não |
| WA_BUSINESS_TOKEN_WEBHOOK (só WHATSAPP-BUSINESS) | Token de verificação que a Meta usa no GET {API_URL}/webhook/meta. É um por servidor, não por instância. | Definido no .env do servidor Evolution e repetido no painel da Meta. | sim |

### Identificadores

Mensagem: data.key.id (id do WhatsApp, ex. '3EB0...'). Ele é único dentro da conversa, não globalmente; a chave de não-duplicar recomendada é (conexao_id, key.remoteJid, key.fromMe, key.id) ou no mínimo (conexao_id, key.id). Precisa de índice único porque a Evolution reenvia o webhook até 10 vezes com espera crescente se não receber 2xx (padrão MAX_ATTEMPTS=10, 5 s inicial, até 300 s). No envio, a resposta de sendText/sendMedia traz key.id: guardar como id do provedor para casar com os status depois. Em MESSAGES_UPDATE o id vem como 'keyId' (e 'messageId' é o id interno do banco da Evolution, não o do WhatsApp). Contato: key.remoteJid. Formatos: pessoa '5511999999999@s.whatsapp.net'; grupo '...@g.us' (aí quem falou vem em key.participant); status '@broadcast' (ignorar); LID '...@lid' = identificador anônimo que o WhatsApp usa quando o número está oculto. No código atual (main), se o remoteJid é @lid e existe key.remoteJidAlt, a Evolution troca o remoteJid pelo número real antes do webhook; a 2.4.0-rc1 adicionou mapeamento e cache LID para número real. Mesmo assim, guardar os dois (telefone normalizado só com dígitos e o jid/LID cru), porque em versões antigas ou sem o alternativo o @lid chega puro. No envio, 'number' aceita só dígitos com DDI (5511999999999); a Evolution testa variantes com e sem o 9 para números do Brasil. Conexão: campo 'instance' (instanceName) no topo do webhook + data.instanceId; 'sender' no topo é o número da PRÓPRIA instância, não do contato.

### Recebimento (webhook)

**Configuração.** Por instância: POST {baseUrl}/webhook/set/{instanceName} com header apikey e corpo {"webhook": {"enabled": true, "url": "https://.../evolution-webhook?conn=<id>", "headers": {"x-webhook-secret": "..."}, "byEvents": false, "base64": true, "events": ["MESSAGES_UPSERT","MESSAGES_UPDATE","SEND_MESSAGE","CONNECTION_UPDATE","QRCODE_UPDATED"]}} (schema do código: enabled e url obrigatórios; a página de doc mostra nomes antigos webhook_by_events/webhook_base64 sem o objeto 'webhook'). Também dá para mandar o mesmo objeto 'webhook' já no POST /instance/create. Consulta: GET /webhook/find/{instance}. byEvents=true acrescenta o nome do evento à URL (ex.: .../messages-upsert). Existe também webhook global no .env (WEBHOOK_GLOBAL_URL, WEBHOOK_GLOBAL_ENABLED, WEBHOOK_EVENTS_*), mas o global NÃO envia headers customizados, então para nós o por instância é o certo. Se 'events' vier vazio com enabled=true, assina todos. Conexão do número (Baileys): POST /instance/create {instanceName, token, qrcode: true, integration: 'WHATSAPP-BAILEYS'} e GET /instance/connect/{instance} devolve {pairingCode, code, base64 (imagem PNG do QR), count}; o QR também chega pelo evento QRCODE_UPDATED; informar o número permite código de pareamento em vez de QR. Estado: GET /instance/connectionState/{instance}.

**Validação de origem.** Não há assinatura HMAC do corpo (confirmado no código webhook.controller.ts). Opções reais: (1) header fixo secreto em webhook.headers, que a Evolution repete em toda chamada e nós comparamos; (2) colocar 'jwt_key' em webhook.headers: a Evolution gera um JWT HS256 assinado com esse valor (iat, exp = agora+600 s, app='evolution', action='webhook') e manda em Authorization: Bearer, sem enviar o jwt_key; o mesmo token é reaproveitado nas retentativas, que podem passar de 10 minutos, então tolerar exp vencido em retentativa ou preferir o header fixo; (3) conferir que 'instance' do payload bate com a conexão da URL. O campo 'apikey' do payload só traz o token da instância se AUTHENTICATION_EXPOSE_IN_FETCH_INSTANCES estiver ligado, então não dá para depender dele. No modo WHATSAPP-BUSINESS, a rota /webhook/meta da própria Evolution só confere o hub.verify_token e não valida o X-Hub-Signature-256 da Meta.

**Eventos.**

- MESSAGES_UPSERT (event 'messages.upsert'): mensagem nova recebida e também mensagens enviadas pelo celular (fromMe=true); tipos 'notify' e 'append' (histórico)
- MESSAGES_UPDATE ('messages.update'): status de entrega/leitura, edição (EDITED) e exclusão (DELETED)
- SEND_MESSAGE ('send.message'): mensagem enviada pela própria API (em 2.2.3 houve bug em que chegava como messages.upsert, issue 1340, fechada)
- MESSAGES_DELETE, MESSAGES_SET (sincronização de histórico), MESSAGES_EDITED
- CONNECTION_UPDATE ('connection.update'): state 'connecting' | 'open' | 'close' | 'refused' + statusReason; no 'open' traz wuid, profileName, profilePictureUrl
- QRCODE_UPDATED: novo QR em base64 ou aviso de limite de QR atingido
- Outros: APPLICATION_STARTUP, CONTACTS_SET/UPSERT/UPDATE, PRESENCE_UPDATE, CHATS_SET/UPSERT/UPDATE/DELETE, GROUPS_UPSERT/UPDATE, GROUP_PARTICIPANTS_UPDATE, NEW_TOKEN, CALL, LABELS_*, STATUS_INSTANCE, REMOVE_INSTANCE; na 2.4.0-rc1 entrou messaging-history.set

**Exemplo de mensagem de texto recebida.**

```
Montado a partir dos campos do código (webhookData + prepareMessage); valores ilustrativos:
{
  "event": "messages.upsert",
  "instance": "vendas-01",
  "data": {
    "key": { "remoteJid": "5511999999999@s.whatsapp.net", "fromMe": false, "id": "3EB0A1B2C3D4E5F6", "remoteJidAlt": "(opcional)", "addressingMode": "(opcional: pn|lid)" },
    "pushName": "Maria",
    "status": "DELIVERY_ACK",
    "message": { "conversation": "Oi, quero saber o preço" },
    "contextInfo": null,
    "messageType": "conversation",
    "messageTimestamp": 1761660000,
    "instanceId": "uuid-da-instancia",
    "source": "android"
  },
  "destination": "https://.../evolution-webhook",
  "date_time": "2026-10-28T10:00:00.000Z",
  "sender": "5511888888888@s.whatsapp.net",
  "server_url": "https://evo.nossodominio.com",
  "apikey": "(token da instância ou null)"
}
Texto pode vir em message.conversation OU message.extendedTextMessage.text (resposta/link). Atenção: date_time tem o fuso local com sufixo Z (bug do código); usar messageTimestamp (segundos Unix) como hora da mensagem.
```

**Mídia recebida.** O tipo vem em data.messageType com os nomes do protocolo do WhatsApp (Baileys): imageMessage, videoMessage, audioMessage (nota de voz tem ptt=true), documentMessage / documentWithCaptionMessage, stickerMessage; dentro de data.message.<tipo> vêm mimetype, caption, fileName, seconds etc. (nomes do protocolo, não detalhados na doc da Evolution). Três formas de obter o arquivo: (1) webhook com base64=true: a Evolution baixa e põe o arquivo em data.message.base64 (aumenta muito o tamanho do POST; vídeos grandes pesam); (2) se o servidor tiver S3/MinIO ligado (S3_ENABLE), grava e põe a URL em data.message.mediaUrl (vídeo só com S3_SAVE_VIDEO); (3) depois, POST {baseUrl}/chat/getBase64FromMediaMessage/{instance} com corpo {"message": <o objeto data recebido, com key e message>, "convertToMp4": false}; devolve mediaType, fileName, caption, size, mimetype, base64. convertToMp4=true converte áudio para mp4. A URL interna do WhatsApp (url/directPath) é criptografada e expira, então não serve para baixar direto. Recomendação: base64 desligado no webhook e baixar pela rota 3 (ou S3) na etapa de processamento, para o webhook responder rápido.

**Status de entrega e leitura.** Evento MESSAGES_UPDATE com data = {keyId, remoteJid, fromMe, participant, status, instanceId, messageId?, pollUpdates?, message?}. Valores de status (src/utils/renderStatus.ts): 0 ERROR, 1 PENDING, 2 SERVER_ACK (servidor recebeu), 3 DELIVERY_ACK (entregue no aparelho), 4 READ (lida), 5 PLAYED (áudio/vídeo reproduzido); também 'EDITED' e 'DELETED'. Casar pelo keyId com o key.id devolvido no envio. Leitura só chega se o contato não desligou a confirmação de leitura. Para marcarmos como lida a mensagem do lead: POST /chat/markMessageAsRead/{instance} {"readMessages": [{"remoteJid": "...", "fromMe": false, "id": "..."}]}.

### Envio

**Autenticação.** Header 'apikey: <token da instância>' (ou a global, mas evitar) e Content-Type: application/json. Sem OAuth; o token não expira.

**Endpoints.**

- Texto: POST {baseUrl}/message/sendText/{instance} — {"number":"5511999999999","text":"Olá","delay":1200,"linkPreview":true,"quoted":{"key":{"id":"..."}},"mentioned":[]} (DTO SendTextDto do código; a OpenAPI nova ainda mostra o formato antigo textMessage.text, que é da v1)
- Mídia (imagem, vídeo, documento, áudio como arquivo): POST {baseUrl}/message/sendMedia/{instance} — JSON {"number":"...","mediatype":"image|video|document|audio","mimetype":"application/pdf","caption":"...","fileName":"proposta.pdf","media":"<URL pública ou base64>"} ou multipart com campo 'file'
- Áudio de voz (aparece como gravado na hora): POST {baseUrl}/message/sendWhatsAppAudio/{instance} — {"number":"...","audio":"<URL ou base64>","encoding":true}; com encoding (padrão true) converte com ffmpeg para ogg/opus 48 kHz mono e envia ptt=true; aceita multipart 'file'
- Vídeo redondo (PTV): POST {baseUrl}/message/sendPtv/{instance} — {"number":"...","video":"<URL ou base64>"}
- Digitando/gravando: POST {baseUrl}/chat/sendPresence/{instance} ou o campo 'delay' no envio (mostra 'digitando' durante o delay)
- Marcar lida: POST {baseUrl}/chat/markMessageAsRead/{instance} — {"readMessages":[{"remoteJid","fromMe","id"}]}
- Checar se o número tem WhatsApp: POST {baseUrl}/chat/whatsappNumbers/{instance} — {"numbers":["55..."]}
- Template (só instância WHATSAPP-BUSINESS): POST {baseUrl}/message/sendTemplate/{instance}
- Resposta de sucesso dos envios: o objeto da mensagem (key{remoteJid, fromMe:true, id}, message, messageType, messageTimestamp, status 'PENDING', instanceId); guardar key.id

**Mídia enviada.** Campo 'media' aceita URL pública (a Evolution baixa com axios) ou base64 puro; ou upload multipart no campo 'file'. Para áudio de voz usar sendWhatsAppAudio (não sendMedia com mediatype audio, que chega como arquivo). Documento: informar fileName e mimetype. Uma URL assinada do Storage do Supabase com validade de alguns minutos funciona, desde que o servidor Evolution alcance a URL.

**Regras e limites.** Pela Evolution não há limite de taxa documentado nem janela de 24 h (isso é regra da Meta e só vale na integração WHATSAPP-BUSINESS, onde fora da janela é preciso template). No modo Baileys o limite real é o risco de banimento do número pelo WhatsApp: volume alto, mensagens para quem não salvou o contato, envio em massa e respostas instantâneas aumentam o risco (não há número publicado; não confirmado). Usar 'delay' e presença 'digitando' para parecer humano. A instância precisa estar 'open'; se cair (celular sem internet por muito tempo, logout pelo app), o envio falha até reconectar por QR. Erros vêm no formato {success:false, error:{code, message}, meta}; com licença 2.4.0 não ativada, tudo devolve 503 LICENSE_REQUIRED.

### Diferenças importantes

- É auto-hospedada: precisamos manter um servidor (Docker, Node 20+, Postgres ou MySQL, Redis recomendado, ffmpeg para áudio). A imagem citada no README é evoapicloud/evolution-api; a doc recomenda fixar a tag (ex.: v2.3.7), nunca 'latest' em produção.
- Um mesmo servidor atende vários números (uma 'instância' por número) e vários tipos de integração: WHATSAPP-BAILEYS (QR code, não oficial), WHATSAPP-BUSINESS (ponte para a Cloud API oficial: token permanente, phone number id, businessId, qrcode=false; webhook da Meta aponta para {API_URL}/webhook/meta) e EVOLUTION (canal genérico que recebe POST em /webhook/evolution). Para o nosso projeto, a integração oficial direta com a Meta provavelmente é melhor feita sem passar pela Evolution, já que a rota /webhook/meta dela não valida a assinatura da Meta.
- Webhook sem assinatura: a validação é por header secreto ou JWT que nós configuramos por instância; o webhook global não manda headers.
- Mensagens enviadas pelo celular do vendedor chegam como messages.upsert com fromMe=true; as enviadas pela API chegam como send.message. A função de entrada precisa distinguir isso para não processar a própria resposta da IA como mensagem do lead.
- Retentativa agressiva (até 10 vezes, backoff até 5 min) e não repete em 400/401/403/404/422: responder 200 rápido e deduplicar por key.id; responder 401 em segredo inválido faz ela parar de tentar.
- LID (@lid): contatos com número oculto podem chegar sem telefone; o código atual troca pelo número real quando há remoteJidAlt, e a 2.4.0 adiciona mapeamento, mas não há garantia em todas as versões.
- Licença a partir da 2.4.0 (ainda pré-lançamento): cada servidor precisa ser ativado no servidor de licenças da Evolution Foundation (gratuito, tier community), com coleta de e-mail, telefone e envio periódico de versão, contadores agregados e IP; sem ativação, as rotas de negócio devolvem 503 LICENSE_REQUIRED.
- Evolution Go é outro produto (Go + whatsmeow) com rotas e webhook próprios; não é compatível de forma confirmada com a API v2, então seria um gateway separado se for usado.
- A documentação oficial nova (docs.evolutionfoundation.com.br) tem lacunas e partes desatualizadas (OpenAPI de sendText no formato v1, sem exemplo de payload de webhook); o código-fonte no GitHub foi a fonte mais confiável para campos.

### Custo

Software gratuito (Apache 2.0 com condições de marca; tier 'community' sem limite de instâncias ou mensagens, segundo a página de licenciamento). Custo real = hospedagem do servidor (VPS, banco, Redis, armazenamento de mídia), não confirmado em valor. No modo WHATSAPP-BUSINESS, as cobranças por conversa/mensagem da Meta continuam valendo (não pesquisado aqui). A Evolution Foundation vende Cloud hospedado, suporte e serviços gerenciados, sem preço confirmado.

### Incertezas da pesquisa

- O exemplo de payload de texto foi montado a partir dos nomes de campo no código (webhookData e prepareMessage), não copiado de um exemplo oficial: a documentação oficial não traz payload de evento. Confirmar com um payload real da nossa instância antes de fechar o parser.
- Os nomes internos de mídia (imageMessage, audioMessage.ptt, documentWithCaptionMessage, mimetype, fileName, seconds) vêm do protocolo do WhatsApp/Baileys; não li a definição do protocolo nesta pesquisa.
- getBase64FromMediaMessage: o corpo é {message: WebMessageInfo, convertToMp4}; não confirmei se basta mandar só key.id (busca no banco da Evolution) ou se precisa do objeto completo — mandar o objeto 'data' recebido inteiro é o caminho seguro.
- A troca automática de @lid pelo número real (remoteJidAlt) foi vista no código da branch main; não confirmei em qual versão estável ela entrou nem se cobre todos os casos.
- Versão: a pesquisa aponta v2.3.7 como estável e 2.4.0 em pré-lançamento (maio/2026); pode haver versão mais nova publicada depois sem eu ter visto. Não confirmei se a 2.4.0 final já saiu.
- Nome exato do campo 'event' no payload: o código manda o nome interno do evento ('messages.upsert', minúsculo com ponto); algumas páginas não oficiais mostram 'MESSAGES_UPSERT'. Tratar os dois.
- Rota de pairing code: não confirmei se o número vai como query (?number=) no GET /instance/connect; o código aceita um número em connectToWhatsapp.
- Limites de envio e risco de banimento no modo Baileys: não há números oficiais; não confirmado.
- Preço da hospedagem e de serviços pagos da Evolution Foundation: não confirmado.
- Evolution Go: status (estável ou beta), autenticação e formato de webhook não confirmados.

### Fontes

- [Releases do repositório Evolution API (v2.3.7 estável, 2.4.0-rc1/rc2)](https://github.com/EvolutionAPI/evolution-api/releases)
- [Release 2.4.0-rc1 (licença obrigatória, mapeamento LID)](https://github.com/EvolutionAPI/evolution-api/releases/tag/2.4.0-rc1)
- [README do repositório (licença, requisitos, imagem Docker, integrações)](https://github.com/EvolutionAPI/evolution-api)
- [Índice da documentação nova (doc.evolution-api.com redireciona para cá)](https://docs.evolutionfoundation.com.br/llms.txt)
- [Doc: Configuração de Webhooks](https://docs.evolutionfoundation.com.br/evolution-api/configuration/webhooks.md)
- [Doc: Licenciamento](https://docs.evolutionfoundation.com.br/licensing/index.md)
- [Doc: Integração WhatsApp Cloud API](https://docs.evolutionfoundation.com.br/evolution-api/integrations/cloudapi.md)
- [Doc: Evolution Channel](https://docs.evolutionfoundation.com.br/evolution-api/integrations/evolution-channel.md)
- [Doc: Create Instance](https://docs.evolutionfoundation.com.br/evolution-api/create-instance.md)
- [Doc: Connect Instance](https://docs.evolutionfoundation.com.br/evolution-api/connect-instance.md)
- [Doc: Send Text / Send Media](https://docs.evolutionfoundation.com.br/evolution-api/send-media-message.md)
- [Doc: Instalação](https://docs.evolutionfoundation.com.br/evolution-api/installation.md)
- [Doc: Evolution Go](https://docs.evolutionfoundation.com.br/evolution-go/index.md)
- [OpenAPI de eventos (webhook set/find)](https://docs.evolutionfoundation.com.br/api-reference/openapi/Evolution-API/events.yaml)
- [Código: webhook.controller.ts (payload, headers, jwt_key, retentativas)](https://raw.githubusercontent.com/EvolutionAPI/evolution-api/main/src/api/integrations/event/webhook/webhook.controller.ts)
- [Código: webhook.schema.ts (corpo do /webhook/set)](https://raw.githubusercontent.com/EvolutionAPI/evolution-api/main/src/api/integrations/event/webhook/webhook.schema.ts)
- [Código: channel.service.ts (sender, apikey, date_time)](https://raw.githubusercontent.com/EvolutionAPI/evolution-api/main/src/api/services/channel.service.ts)
- [Código: sendMessage.dto.ts (corpos de envio)](https://raw.githubusercontent.com/EvolutionAPI/evolution-api/main/src/api/dto/sendMessage.dto.ts)
- [Código: sendMessage.router.ts (rotas de envio)](https://raw.githubusercontent.com/EvolutionAPI/evolution-api/main/src/api/routes/sendMessage.router.ts)
- [Código: chat.router.ts e chat.dto.ts (getBase64FromMediaMessage, markMessageAsRead)](https://raw.githubusercontent.com/EvolutionAPI/evolution-api/main/src/api/dto/chat.dto.ts)
- [Código: renderStatus.ts (valores de status)](https://raw.githubusercontent.com/EvolutionAPI/evolution-api/main/src/utils/renderStatus.ts)
- [Código: whatsapp.baileys.service.ts (messages.upsert, LID, base64, áudio, connection.update)](https://raw.githubusercontent.com/EvolutionAPI/evolution-api/main/src/api/integrations/channel/whatsapp/whatsapp.baileys.service.ts)
- [Código: meta.router.ts (webhook da Cloud API sem validação de assinatura)](https://raw.githubusercontent.com/EvolutionAPI/evolution-api/main/src/api/integrations/channel/meta/meta.router.ts)
- [Issue 1340: envio pela API chegando como messages.upsert (v2.2.3)](https://github.com/evolution-foundation/evolution-api/issues/1340) (não oficial)

### Conferência

**Veredito.** Sim, a pesquisa é confiável no essencial. Batem com o código-fonte: as rotas, o corpo do /webhook/set (objeto 'webhook'), a validação por header fixo ou JWT, as retentativas (10 tentativas, 5 s a 300 s, sem repetir em 400/401/403/404/422), os campos de envio e os status de 0 a 5. Quatro pontos estão errados e precisam ser corrigidos antes de desenhar o banco: o evento que traz edição e exclusão, o formato de erro, o nome da variável do S3 (com o efeito real sobre vídeo) e o formato aceito em 'number'.

**Corrigido pela conferência** (vale sobre o texto da pesquisa):

- **Pesquisa dizia:** O evento MESSAGES_UPDATE traz status de entrega e leitura, edição (EDITED) e exclusão (DELETED).
  **Correção:** No código, o MESSAGES_UPDATE só leva status de entrega e leitura, mapeados de 0 a 5 (se o valor não for reconhecido, vira 'SERVER_ACK'). A exclusão chega em outro evento, MESSAGES_DELETE, com o conteúdo {...key, status:'DELETED'}. A edição feita pelo contato chega em MESSAGES_EDITED, cujo conteúdo é o protocolMessage cru. A edição feita pela própria API chega em SEND_MESSAGE_UPDATE. Para receber edições e exclusões, é preciso assinar MESSAGES_EDITED e MESSAGES_DELETE explicitamente, e a função de entrada precisa tratar cada formato.
  **Fonte:** https://raw.githubusercontent.com/EvolutionAPI/evolution-api/main/src/api/integrations/channel/whatsapp/whatsapp.baileys.service.ts e https://raw.githubusercontent.com/EvolutionAPI/evolution-api/main/src/api/types/wa.types.ts
- **Pesquisa dizia:** Os erros vêm no formato {success:false, error:{code, message}, meta}.
  **Correção:** Esse formato aparece só na OpenAPI da documentação nova. O tratador global de erros do código (linha 2.3.x, branch main) devolve {status, error, response:{message}}, por exemplo {status:400, error:'Bad Request', response:{message:[...]}}. O 503 com code 'LICENSE_REQUIRED' só é descrito nas notas da 2.4.0-rc1, e o main não tem esse middleware. A função de envio deve ler os dois formatos.
  **Fonte:** https://raw.githubusercontent.com/EvolutionAPI/evolution-api/main/src/main.ts
- **Pesquisa dizia:** Com S3/MinIO ligado (S3_ENABLE), a Evolution grava a mídia e põe a URL em data.message.mediaUrl; vídeo só entra com S3_SAVE_VIDEO.
  **Correção:** A variável se chama S3_ENABLED, não S3_ENABLE; S3_SAVE_VIDEO existe. O efeito sobre vídeo é mais grave do que a pesquisa diz. Com S3 ligado e S3_SAVE_VIDEO desligado, o código executa um 'return' que encerra o tratamento inteiro do messages.upsert ANTES do envio do webhook. Assim, o vídeo recebido nunca chega ao webhook, e as mensagens seguintes do mesmo lote também se perdem. Além disso, o bloco do S3 só roda quando DATABASE_SAVE_DATA_NEW_MESSAGE está ligado. Se usarmos S3, S3_SAVE_VIDEO tem de ficar true.
  **Fonte:** https://raw.githubusercontent.com/EvolutionAPI/evolution-api/main/src/config/env.config.ts e https://raw.githubusercontent.com/EvolutionAPI/evolution-api/main/src/api/integrations/channel/whatsapp/whatsapp.baileys.service.ts
- **Pesquisa dizia:** No envio, 'number' aceita só dígitos com DDI (5511999999999).
  **Correção:** O campo 'number' passa pela função createJid. Ela aceita sem mudança um jid completo: '@s.whatsapp.net', '@g.us', '@lid' ou '@broadcast'. Fora isso, tira '+', espaços, parênteses e qualquer outro caractere que não seja dígito. Para o Brasil, ela mesma normaliza o número: com 13 dígitos e DDD a partir de 31, remove o nono dígito quando o dígito seguinte é 7 ou maior. A checagem das variantes com e sem o 9 fica em outra função (whatsappNumber). Na prática, dá para enviar direto para um contato '@lid' passando o jid cru.
  **Fonte:** https://raw.githubusercontent.com/EvolutionAPI/evolution-api/main/src/utils/createJid.ts

**Não confirmado:**

- A resposta dos envios vem com status 'PENDING': o código monta a resposta com status[message.status] (função prepareMessage), mas não encontrei onde o valor PENDING é definido. Conferir com um envio real.
- O exemplo de payload de texto continua montado pela pesquisa. Confirmei no código os campos de prepareMessage (key, pushName, status, message, contextInfo, messageType, messageTimestamp, instanceId, source) e os do topo (event, instance, data, destination, date_time, sender, server_url, apikey). Não confirmei se messageTimestamp sempre chega como número em segundos.
- A afirmação de que key.id é único só dentro da conversa, e não no mundo todo, não aparece em fonte oficial da Evolution.
- Fixar a tag da imagem (ex.: v2.3.7): a página oficial atual de Docker usa evoapicloud/evolution-api:v2.1.1 no exemplo e não recomenda fixar versão de forma explícita. O README usa :latest. A recomendação de não usar latest aparece só na documentação antiga (doc.evolution-api.com/v2/pt/updates). A tag v2.3.7 existe no Docker Hub.
- 2.4.0 final: a página de releases ainda mostra só a 2.4.0-rc2 (17/05/2026, 'Use for validation only'). O código lido como 'main' não tem o middleware de licença, ou seja, corresponde à linha 2.3.x. O comportamento da 2.4.0 (503 LICENSE_REQUIRED, chave global usada como licença inicial) vem só das notas de release, não do código nem da documentação de licenciamento.
- Mensagem enviada pelo celular chega como messages.upsert com fromMe=true: o código não filtra fromMe nesse evento, mas usa emitOwnEvents:false. Confirmar em teste real.
- O envio do webhook é aguardado (await) dentro de emit(), com todas as retentativas. Não confirmei se isso atrasa ou embaralha a ordem dos eventos seguintes enquanto nosso endpoint estiver fora do ar.
- Limites de envio e risco de banimento no modo Baileys: não há número publicado.
- Preço do Cloud hospedado, do suporte e dos serviços gerenciados da Evolution Foundation: a página de licenciamento lista esses serviços, mas sem preço. Também não há valor de hospedagem.
- Tamanho máximo de mídia (envio e recebimento): não está documentado na Evolution.
- Evolution Go: a documentação não diz se é estável ou beta nem se é compatível com a v2. A página de webhooks dele mostra contrato diferente (eventos Message/Receipt, instanceToken no payload, 5 tentativas a cada 30 s, apikey global).

**Lacunas que importam para o desenho:**

- Status depende do banco da própria Evolution: com DATABASE_SAVE_DATA_NEW_MESSAGE ligado, se a mensagem original não estiver lá, o MESSAGES_UPDATE é pulado sem aviso ('Original message not found for update. Skipping'). No código, o padrão dessas variáveis é false; no .env.example, é true. Precisamos decidir e documentar essa configuração do servidor.
- Incerteza da pesquisa resolvida, getBase64FromMediaMessage: se o corpo trouxer message.message, a Evolution usa esse conteúdo direto. Se trouxer só a key, ela procura a mensagem no próprio banco, o que só funciona com o salvamento de mensagens ligado. Mandar o objeto 'data' inteiro continua sendo o caminho seguro.
- LID nos status: a troca de @lid pelo número real (remoteJidAlt) só é feita no messages.upsert, e já está na 2.3.7. O MESSAGES_UPDATE e o MESSAGES_DELETE podem chegar com remoteJid @lid, e o banco da Evolution guarda a versão @lid. Casar status só por (conexão, keyId), nunca pelo remoteJid.
- markMessageAsRead descarta sem aviso as chaves cujo remoteJid é @lid: só aceita grupo ou número no formato @s.whatsapp.net. A resposta é sempre {message:'Read messages', read:'success'}, então um sucesso aparente não garante que a mensagem foi marcada.
- Bug na 2.3.7: contatos @lid eram tratados como inexistentes, o que fazia o envio com 'delay' (sendMessageWithTyping) e o sendPresence darem erro. A correção só saiu na 2.4.0-rc2, que ainda é pré-lançamento. Conferir antes de usar delay/presença com leads @lid.
- Tempo limite do webhook: a Evolution espera 30 s por padrão (WEBHOOK_REQUEST_TIMEOUT_MS; o .env.example usa 60000). Passou disso, ela tenta de novo e gera duplicata. A função de entrada tem de gravar e responder 2xx rápido, com índice único em (conexão, key.id).
- O campo 'apikey' do payload carrega o token da instância quando AUTHENTICATION_EXPOSE_IN_FETCH_INSTANCES=true, e o .env.example vem com true. Se guardarmos o payload cru, o segredo vai junto: retirar esse campo antes de gravar ou desligar a variável.
- Telemetria já existe na 2.3.x: TELEMETRY_ENABLED vem ligada por padrão. Segundo o README, coleta rotas usadas e versão; uma fonte não oficial diz que envia também nomes de instância. Decidir se desliga.
- No modo WHATSAPP-BUSINESS, o status vem com os nomes da Meta em maiúsculas (item.status.toUpperCase(), ex.: SENT, DELIVERED, READ, FAILED), diferente do Baileys (SERVER_ACK, DELIVERY_ACK, READ, PLAYED). Também só repassa uma lista fixa de tipos (text, image, video, audio, document, sticker, location, contacts, interactive, button, reaction). Se esse modo for usado, cada integração precisa da sua tabela de conversão de status.
- Mensagens de status do WhatsApp ('status@broadcast') e de grupo continuam disparando MESSAGES_UPSERT. A Evolution só ignora grupos se o ajuste groupsIgnore estiver ligado. O filtro precisa estar na nossa função ou nos ajustes da instância (groupsIgnore, readMessages, readStatus, alwaysOnline, rejectCall, syncFullHistory), que podem ir já no /instance/create.
- Incerteza da pesquisa resolvida, código de pareamento: a rota GET /instance/connect/{instance} junta os parâmetros da URL aos dados da instância, e connectToWhatsapp lê 'number' desses dados. Logo, ?number=55... funciona, por dedução do código (a documentação não traz o parâmetro).
- Incerteza da pesquisa resolvida, 'hash' do create: é um texto simples, igual ao 'token' informado. Se nenhum token for enviado, é um UUID v4 em maiúsculas. Guardar por conexão.
- Valores padrão inseguros: AUTHENTICATION_API_KEY tem padrão 'BQYHJGJHJ' no código, e WA_BUSINESS_TOKEN_WEBHOOK tem padrão 'evolution'. Ambos precisam ser trocados no servidor.
- Documentação oficial inconsistente com o código: o /webhook/set aparece sem o objeto 'webhook' e com 'webhook_by_events'; o sendText aparece no formato textMessage.text; o envio de mídia em multipart aparece com o campo 'media' binário, mas o código espera 'file'. Tomar o código-fonte como contrato e testar com payload real.
- Conferido e mantido: o /webhook/set exige o objeto 'webhook' {enabled, url, headers, byEvents, base64, events}. Com byEvents ligado, a URL ganha o sufixo do evento em minúsculas e com hífen (ex.: messages-upsert). O webhook global não envia headers nem o JWT. O JWT é gerado uma vez e reaproveitado em todas as retentativas, com validade de 600 s, enquanto as retentativas podem passar de 20 minutos.

---

## 6. Plataforma: Lovable Cloud + TanStack Start

_Plataforma: Lovable Cloud + TanStack Start (onde ficam webhooks, filas e tarefas agendadas)_

### Resumo

O Lovable Cloud é o backend gerenciado do Lovable, montado sobre o Supabase. Ele traz banco Postgres, autenticação, Storage, edge functions, Jobs (tarefas agendadas), Secrets e Logs. A doc diz que ele "utilizes Supabase's open-source foundation". Num projeto novo em TanStack Start como o fresh-start, a doc confirma que o Lovable escreve o código de servidor como "server function" do app, e não como edge function, que fica para os apps antigos em React+Vite. Para o nosso caso, o webhook de cada gateway pode ser uma rota de servidor em src/routes (vai junto pelo git) ou uma edge function do Supabase (quem publica é o agente do Lovable). Agendamento e fila existem dentro do próprio banco: pg_cron, pg_net, pgmq e vault aparecem na lista de extensões suportadas. Tudo é mantido pelo Lovable (empresa privada). As partes que vêm do Supabase seguem a doc oficial do Supabase.

### Credenciais e ids

| Nome | O que é | Onde obter | Segredo? |
|---|---|---|---|
| SUPABASE_URL | URL do projeto Supabase do Lovable Cloud. O código lê com process.env['SUPABASE_URL'] em client.server.ts e auth-middleware.ts. | Criada pelo Lovable (segredo automático com prefixo SUPABASE_). Neste repo o ref é gdozagykjkjxqygdfpja (supabase/config.toml). | não |
| SUPABASE_SERVICE_ROLE_KEY | Chave de administrador que ignora o RLS. É usada por supabaseAdmin (client.server.ts) e é a que o webhook e o worker de envio usariam para gravar em mensagens e nas filas. | Criada pelo Lovable e recriada no remix. Só existe no ambiente do Lovable (pela doc está nas edge functions; pelo código, também no servidor do app via process.env). | sim |
| SUPABASE_PUBLISHABLE_KEY | Chave pública usada por requireSupabaseAuth (auth-middleware.ts) junto com o token do usuário. | Criada pelo Lovable. Vai no .env versionado (valor público). | não |
| LOVABLE_CRON_SECRET (e LOVABLE_CRON_SECRET_PREVIOUS) | Senha que protege as rotas chamadas por tarefa agendada. cron-auth.ts exige o cabeçalho 'Authorization: Bearer <segredo>' e compara por hash SHA-256 com timingSafeEqual. Aceita o valor atual e o anterior (troca sem derrubar). Sem ela, a rota devolve 500, e com token errado devolve 401. | Gerada pelo Lovable (prefixo reservado LOVABLE_). Não aparece em nenhuma página pública: o que se sabe vem só do código gerado em src/integrations/supabase/cron-auth.ts. | sim |
| LOVABLE_API_KEY | Chave do gateway de IA do Lovable (para a etapa 'processar resposta na IA'). Tem botão Rotate. | Gerada pelo Lovable e recriada no remix. | sim |
| Segredos manuais por gateway (ex.: token da Meta, app secret, token Z-API, apikey Evolution, chave Zernio) | Credenciais de cada gateway. A doc diz que os segredos são 'injected into your project's Edge Functions and server-side integrations at runtime', ficam só para escrita (não dá para ler de novo) e nunca vão ao navegador. | O Davi cadastra em More → Settings → Secrets ou no campo seguro do chat do Lovable. NÃO vão junto no remix: precisam ser recadastrados. | sim |
| Credenciais por conexão guardadas no banco (alternativa) | Se houver várias conexões do mesmo gateway (vários números), um Secret por nome não escala. A extensão supabase_vault ('Encrypted secrets stored in the database') está na lista suportada e pode guardar o token de cada conexão. Isto é dedução: a doc não dá um padrão para isso. | Tabela de conexões + vault, gravado pela tela do app. Não vai no remix (dado). | sim |

### Identificadores

No nível da plataforma (os ids de cada gateway ficam com as outras pesquisas): (1) Mensagem: não existe deduplicação automática nem no Lovable nem no Supabase. É preciso uma restrição única na tabela de mensagens, por exemplo (gateway, conexao_id, id_externo_da_mensagem), e gravar com INSERT ... ON CONFLICT (colunas) DO NOTHING. Isso importa porque os gateways reenviam webhook quando a resposta demora ou falha. (2) Fila pgmq: cada item recebe msg_id (bigint), usado em pgmq_public.archive/delete(queue_name, message_id). A entrega é 'exactly once' só dentro da janela de visibilidade, então o processamento tem que poder rodar duas vezes sem efeito duplicado. (3) Conexão: o webhook precisa saber de qual conexão veio. Sugestão (dedução): pôr o id da conexão na URL (ex.: /api/public/whatsapp/evolution/<conexao_id>, ou ?conexao=) e/ou ler o identificador da instância no corpo. (4) Projeto: ref do Supabase gdozagykjkjxqygdfpja. URL de edge function no formato https://<ref>.supabase.co/functions/v1/<nome> (exemplo na doc de Payments). Rota do app em https://<subdominio>.lovable.app/<caminho> ou domínio próprio. A doc de Payments mostra também a URL de preview 'https://project--<id>-dev.lovable.app/api/public/payments/webhook'. (5) No remix a cópia ganha outro ref, outras chaves e outra URL: as URLs de webhook cadastradas em cada gateway têm de ser trocadas.

### Recebimento (webhook)

**Configuração.** Duas opções de endpoint público. (A) ROTA DE SERVIDOR DO TANSTACK START no código do app [doc TanStack + dedução do código]: arquivo em src/routes (ex.: src/routes/api/public/webhooks/zapi.ts) com createFileRoute(...)({ server: { handlers: { POST: async ({ request }) => ... } } }). O corpo cru sai com request.text() e a resposta é um Response. Vai pelo git (commit na main), mas só fica no ar no endereço público depois de Publicar. A doc de hosting diz que mudanças 'don't affect the live site until you open the Publish dialog again'. A doc do conector WhatsApp do Lovable exige isso: 'The receiver must be published' e o app tem de ser TanStack Start. A doc 'any-api' confirma que em app TanStack Start 'Lovable writes a server function'. O build usa nitro com alvo cloudflare (comentário em vite.config.ts), então o servidor roda, por dedução, em Cloudflare Workers. Não está confirmado se o Lovable usa os mesmos limites do Workers Paid. (B) EDGE FUNCTION DO SUPABASE [doc Lovable + Supabase]: https://<ref>.supabase.co/functions/v1/<nome>. O agente do Lovable escreve e publica ('Lovable writes, deploys, and maintains the function'), e a tela não tem botão de criar. Por padrão exige JWT; para webhook externo, o Supabase manda usar [functions.<nome>] verify_jwt = false no config.toml (a doc do Lovable não fala nisso). Ela continua no ar mesmo sem publicar o app e não depende do deploy do front. O CLAUDE.md do projeto proíbe criar supabase/functions/ pelo git: só o agente do Lovable publica. Padrão recomendado para os dois: validar, gravar a mensagem bruta + normalizada na tabela única (ON CONFLICT DO NOTHING), pôr na fila e responder 200 rápido. O processamento pesado fica fora do webhook.

**Validação de origem.** A plataforma não valida a origem do webhook: cada função precisa fazer isso. Na rota do app [dedução do código]: o csrfMiddleware de src/start.ts tem filter handlerType === 'serverFn', então protege só as server functions e não bloqueia POST externo em rota de servidor (bom para webhook, mas a rota fica totalmente aberta). requireSupabaseAuth não serve para webhook (exige o JWT de um usuário). Formas de validar: assinatura HMAC sobre o corpo cru (request.text() antes do JSON.parse; para comparar, dá para seguir o padrão de cron-auth.ts, que usa node:crypto createHash + timingSafeEqual), token no cabeçalho ou token secreto na URL/query (para gateway que não assina), e checar se a conexão existe e está ativa. Na edge function: com verify_jwt = false a doc do Supabase avisa que qualquer um pode chamar, então vale a mesma validação manual. Os segredos de validação ficam em Secrets (ou no vault, por conexão).

**Eventos.**

- Não se aplica à plataforma (os eventos são de cada gateway). Do lado da plataforma: o Jobs registra cada execução com início, fim e status (Succeeded, Failed, Running), e o pg_cron grava em cron.job_run_details, que não é limpo sozinho (a doc do Supabase sugere uma limpeza diária de 7 dias).
- Logs [doc Lovable]: 'Server logs' (execução do worker do servidor, só em projetos TanStack Start), 'Function edge logs', 'Edge logs', 'PostgreSQL logs', 'Realtime logs' e outros, em More → Settings → Logs. A janela relativa vai até 5 dias, os logs não chegam ao vivo (precisa de Refresh) e dá para baixar em JSON. Não há fonte de log separada para Jobs. Para guardar mais tempo, a doc sugere gravar log próprio no app: na prática, uma tabela de eventos de webhook com o payload bruto.

**Exemplo de mensagem de texto recebida.**

```
Não se aplica (tema de plataforma, sem payload de mensagem). Pedido que a tarefa agendada faria à rota protegida, por dedução de cron-auth.ts: POST https://<app>/api/<rota-do-job> com cabeçalho Authorization: Bearer <LOVABLE_CRON_SECRET>. O corpo não está confirmado.
```

**Mídia recebida.** Não se aplica diretamente (depende do gateway). Limites da plataforma que afetam mídia: Supabase Storage para guardar os arquivos (a doc de cloud diz que banco, usuários e Storage são um backend só; o remix não copia os arquivos). Na edge function: memória de 256MB, 2s de CPU por pedido e no máximo 150s até responder (senão 504) [doc Supabase]. No servidor do app, se for Cloudflare Workers (dedução): 128MB de memória por isolate e corpo de pedido de 100MB ou mais conforme o plano da conta [doc Cloudflare, aplicação ao Lovable não confirmada]. Recomendação (dedução): o webhook grava só a referência da mídia (id/URL) e um passo da fila baixa e sobe para o Storage, para não estourar memória nem tempo no webhook.

**Status de entrega e leitura.** Não se aplica à plataforma. O que importa aqui: o status de entrega e leitura chega pelo mesmo webhook de cada gateway e deve atualizar a linha já gravada (pelo id externo da mensagem enviada), usando UPDATE e tratando 0 linhas como 'status chegou antes do registro' (guardar e tentar de novo ou criar um registro de evento).

### Envio

**Autenticação.** Worker de envio e de processamento (tarefa agendada) [dedução do código]: rota de servidor do app protegida por authenticateCronRequest(request) de src/integrations/supabase/cron-auth.ts, ou seja, o cabeçalho 'Authorization: Bearer <LOVABLE_CRON_SECRET>'. Na rota, o banco é acessado com supabaseAdmin, importado dentro do handler (const { supabaseAdmin } = await import('@/integrations/supabase/client.server')). A chamada ao gateway usa o segredo do gateway lido de process.env (Secrets) ou do vault por conexão. Alternativa: edge function chamada pelo pg_cron via net.http_post com o cabeçalho apikey/Authorization (exemplo na doc do Supabase), o que exige guardar a chave usada pelo cron (vault é o lugar natural; não confirmado no Lovable).

**Endpoints.**

- Agendar no banco [doc Supabase]: select cron.schedule('nome', '30 seconds', $$ <SQL ou chamada> $$). Aceita de 1 a 59 segundos ('[1-59] seconds') se o Postgres for 15.1.1.61 ou mais novo. Remover: select cron.unschedule('nome'). Histórico: cron.job_run_details.
- Chamar HTTP a partir do banco [doc Supabase]: net.http_post(url:=..., headers:=jsonb_build_object(...), body:=..., timeout_milliseconds:=5000), extensão pg_net (suportada no Lovable Cloud).
- Fila [doc Supabase Queues]: pgmq_public.send(queue_name text, message jsonb, sleep_seconds int default 0); send_batch(queue_name, messages jsonb[], sleep_seconds); read(queue_name, sleep_seconds = tempo de invisibilidade, n = quantidade); pop(queue_name) lê e apaga; archive(queue_name, message_id bigint); delete(queue_name, message_id bigint). Extensão pgmq está na lista suportada do Lovable Cloud.
- Rota de servidor do app [doc TanStack]: src/routes/<caminho>.ts com server.handlers.POST, que devolve Response/Response.json. Usar para o webhook de entrada de cada gateway e para o worker de saída de cada gateway (chamado pelo agendamento).
- Edge function [doc Lovable/Supabase]: https://<ref>.supabase.co/functions/v1/<nome>, criada e publicada pelo agente do Lovable.

**Mídia enviada.** Não se aplica à plataforma. A mídia de saída (áudio da IA, documento) fica no Supabase Storage. O worker gera uma URL (pública ou assinada) ou baixa e manda em base64, conforme o gateway exigir.

**Regras e limites.** [Doc Lovable] Jobs: agenda por pedido no chat ou SQL; a tela (More → Database → Manage → Jobs) só liga, desliga e mostra o histórico. A doc NÃO diz o intervalo mínimo, o tempo máximo, o formato aceito nem como o job chama a rota. Jobs mantêm o projeto ativo (não pausa sozinho) e cada execução gasta créditos de Cloud. Plano Free: até 1.000 pedidos de servidor por projeto a cada 10 s (carregamento de página e server function contam); acima disso aparece 'App temporarily unavailable'. Edge functions não rodam com o projeto pausado. [Doc Supabase] Cron: tudo que for de 1 a 59 s ('every second to once a year'); recomenda no máximo 8 jobs ao mesmo tempo e cada um com menos de 10 min. Edge function: 256MB, 2s de CPU por pedido, tempo total de 150s (Free) ou 400s (pago), 150s até responder, EdgeRuntime.waitUntil para continuar depois da resposta dentro desses limites. Não está confirmado qual plano do Supabase o Lovable Cloud usa. [Doc Cloudflare; aplicação ao Lovable é dedução] Workers Paid: 30s de CPU por pedido (padrão, até 5 min), tempo total sem limite enquanto o cliente está conectado, waitUntil até 30s depois da resposta, 10.000 subrequests (50 no Free) e 10ms de CPU no Free. Consequência prática (dedução): webhook responde rápido e só grava; o lote (agrupar mensagens, chamar a IA, enviar) roda em ciclos curtos do cron (ex.: a cada 5–10 s), cada ciclo pegando poucos itens da fila com tempo de invisibilidade (read com sleep_seconds), para não depender de execução longa.

### Diferenças importantes

- ROTA DO APP x EDGE FUNCTION. Quem publica: a rota vai pelo git (commit na main) e entra no ar no Publicar; a edge function é escrita e publicada pelo agente do Lovable (no projeto, com OK do Davi, e o git não publica edge). URL: a da rota é <app>.lovable.app/<caminho> ou domínio próprio e muda se o domínio mudar; a da edge é <ref>.supabase.co/functions/v1/<nome> e muda no remix. Tempo: a edge tem 2s de CPU e 150/400s no total [doc Supabase]; a rota segue o runtime do Lovable (Workers, por dedução), sem número confirmado pelo Lovable. Segredos: os dois leem Secrets (process.env na rota, pelo código; Deno.env.get na edge, pela doc). Logs: a rota aparece em 'Server logs' e a edge em 'Function edge logs/Edge logs'. Preview: a rota existe também na URL de preview (project--<id>-dev.lovable.app, citada na doc de Payments), mas a doc do conector WhatsApp só entrega a app publicada.
- A doc do Lovable confirma que, em app TanStack Start, o código de servidor que ele gera é server function do app ('Lovable writes a server function'); edge function é o padrão dos apps antigos em React+Vite. Na migração para TanStack Start, a doc diz que o código chamado de fora (webhooks, tarefas agendadas) 'keeps its current web address': ou seja, os projetos antigos continuam com webhooks em edge.
- O conector oficial de WhatsApp Business do Lovable só entrega para app publicada em TanStack Start e só para UM projeto por conexão ('cannot go to multiple projects at once'). A decisão sobre o lugar do webhook desse gateway, portanto, já está tomada: rota do app.
- Fila nativa: SIM. pgmq ('message queues') e pg_cron, pg_net e supabase_vault estão na lista de extensões suportadas da doc de Database do Lovable. O Supabase Queues expõe pgmq_public.send/read/pop/archive/delete. Alternativa sem extensão: tabela própria de fila (send_queue) com status e 'FOR UPDATE SKIP LOCKED' numa função. Isso é dedução e é o que a Nina já faz hoje, segundo o pedido.
- Tarefa agendada: a doc do Jobs não explica o mecanismo. Pelo código (cron-auth.ts gerado pelo Lovable, que aceita o segredo atual e o anterior) e pela lista de extensões, a dedução é que o Job do Lovable chama uma rota do app com Bearer LOVABLE_CRON_SECRET, provavelmente via pg_cron + pg_net. Não confirmado. Isso deixa duas formas possíveis: (1) Job do Lovable chamando uma rota protegida em src/ (padrão do CLAUDE.md do projeto); (2) pg_cron rodando SQL puro no banco (sem HTTP) para a parte que é só banco, como agrupar mensagens em lote.
- Remix: vão o código (rotas de servidor e cron-auth.ts) e a estrutura do banco (tabelas, schema). A doc de cloud diz ainda que 'The structure of backend-related data, such as tables and edge functions, is copied over without any information'. NÃO vão os dados (filas pgmq com itens, mensagens, conexões), os segredos manuais (tokens dos gateways), os conectores (o WhatsApp do Lovable tem de ser religado), a publicação nem o domínio. Os segredos automáticos SUPABASE_*/LOVABLE_* (o LOVABLE_CRON_SECRET deve estar entre eles, por dedução) são recriados. Jobs/agendamentos: a doc não diz se vão. Como o cron.job é dado do schema cron, é provável que NÃO vão. Manter o SQL de cron.schedule numa migration ou na lista 'Depois do remix' (dedução).
- Postgres via Lovable: mudança de estrutura (criar fila pgmq, cron.schedule, funções) vai por migration aplicada pelo agente do Lovable (drizzle/migrations/). O SQL editor só aceita CREATE EXTENSION das extensões suportadas. O CLAUDE.md do projeto proíbe mudar o banco por outro caminho e diz que trigger, função, extensão e tarefa agendada precisam conferir se a migration veio.

### Custo

[Doc Lovable] Tudo sai de um saldo único de créditos. O uso de backend e de IA conta como 'Run credits': Database (servidor + armazenamento; instância maior gasta mais por hora), Compute (código em segundo plano), Network, Storage, Realtime e AI (por chamada de modelo, conforme modelo e tokens). Planos Free, Pro e Business ganham 20 créditos/mês de Cloud e 4 créditos/mês de IA ('temporary, subject to change'), sem acumular. 'Frequent or long-running scheduled jobs add up': um cron a cada poucos segundos gasta crédito continuamente e impede a pausa automática do projeto. A doc não dá preço por execução, por pedido nem por invocação (não confirmado). Inngest, se for usado, é cobrado pelo Inngest. pgmq/pg_cron não têm cobrança própria além do uso do banco (dedução).

### Incertezas da pesquisa

- Como o Job do Lovable executa por baixo (pg_cron + pg_net chamando a rota? serviço próprio?) e de onde ele lê o LOVABLE_CRON_SECRET: não confirmado. O segredo não aparece em nenhuma página pública. O que se sabe vem do cron-auth.ts gerado.
- Intervalo mínimo, tempo máximo e quantidade máxima de Jobs no Lovable: não confirmados. O Supabase Cron aceita de 1 a 59 s, mas o Lovable não diz se o Jobs aceita.
- Onde o servidor do app roda e com quais limites: o vite.config.ts indica nitro com alvo cloudflare (dedução: Cloudflare Workers). Os limites de CPU, tempo e corpo do Lovable não estão documentados, e os números do Cloudflare citados podem não valer para a conta do Lovable.
- Plano do Supabase por trás do Lovable Cloud (Free 150s x pago 400s de tempo total na edge): não confirmado.
- Se a URL de preview (project--<id>-dev.lovable.app) recebe webhook externo de forma estável e se ela exige login: não confirmado. A doc do conector WhatsApp diz que só a app publicada recebe.
- Se Jobs (cron.job), filas pgmq criadas e edge functions vão junto no remix: a doc de remix não cita. A doc de cloud diz que 'tables and edge functions' vão sem dados. Os Jobs não estão confirmados.
- Se uma rota de servidor que o desenvolvedor cria em src/ e sobe pelo git é publicada igual às que o agente cria: deduzido do CLAUDE.md do projeto e da doc de hosting (publicar leva um retrato do projeto). Não testado.
- O caminho /api/public/... aparece como exemplo na doc de Payments, mas não é documentado como regra (por exemplo, se rotas fora de /api/public têm alguma proteção da plataforma). Não confirmado.
- Se process.env no servidor do app tem os Secrets manuais (a doc fala em 'Edge Functions and server-side integrations'): deduzido do código gerado, que lê SUPABASE_SERVICE_ROLE_KEY e LOVABLE_CRON_SECRET por process.env. Não confirmado para segredos manuais.

### Fontes

- [Lovable – Jobs](https://docs.lovable.dev/features/jobs.md)
- [Lovable – Edge functions](https://docs.lovable.dev/features/edge-functions.md)
- [Lovable – Built-in backend (Cloud)](https://docs.lovable.dev/features/cloud.md)
- [Lovable – Database (extensões pg_cron, pg_net, pgmq, supabase_vault; migrations)](https://docs.lovable.dev/features/database.md)
- [Lovable – Secrets](https://docs.lovable.dev/features/secrets.md)
- [Lovable – Logs](https://docs.lovable.dev/features/logs.md)
- [Lovable – How Lovable hosts your app](https://docs.lovable.dev/features/hosting.md)
- [Lovable – Remix a project](https://docs.lovable.dev/features/projects/remix.md)
- [Lovable – Upgrade to TanStack Start](https://docs.lovable.dev/features/upgrade-to-tanstack-start.md)
- [Lovable – Integrate any API (server function em TanStack Start)](https://docs.lovable.dev/integrations/any-api.md)
- [Lovable – WhatsApp Business connector](https://docs.lovable.dev/integrations/whatsapp.md)
- [Lovable – Payments (exemplos de URL de webhook edge e /api/public)](https://docs.lovable.dev/features/payments.md)
- [Lovable – Project usage and costs](https://docs.lovable.dev/features/project-usage.md)
- [Lovable – Inngest](https://docs.lovable.dev/integrations/inngest.md)
- [Lovable – Telegram / Twilio (endpoint público criado no projeto)](https://docs.lovable.dev/integrations/twilio.md)
- [Supabase – Edge Functions limits](https://supabase.com/docs/guides/functions/limits)
- [Supabase – Function configuration (verify_jwt)](https://supabase.com/docs/guides/functions/function-configuration)
- [Supabase – Background tasks (EdgeRuntime.waitUntil)](https://supabase.com/docs/guides/functions/background-tasks)
- [Supabase – Cron](https://supabase.com/docs/guides/cron)
- [Supabase – Cron quickstart](https://supabase.com/docs/guides/cron/quickstart)
- [Supabase – Queues](https://supabase.com/docs/guides/queues)
- [Supabase – Queues API (pgmq_public)](https://supabase.com/docs/guides/queues/api)
- [TanStack Start – Server routes](https://tanstack.com/start/latest/docs/framework/react/guide/server-routes)
- [Cloudflare Workers – Limits](https://developers.cloudflare.com/workers/platform/limits/)
- [Código do projeto: src/integrations/supabase/cron-auth.ts, client.server.ts, auth-middleware.ts, src/start.ts, src/server.ts, vite.config.ts, CLAUDE.md](/work/fresh-start) (não oficial)

### Conferência

**Veredito.** A pesquisa é confiável no geral. Os números do Supabase, do Cloudflare e do Lovable conferem com a documentação atual, e as deduções estão marcadas como deduções. Achei um erro de fato: o esquema pgmq_public não vem junto com a extensão da fila. Achei também uma citação inexata do conector de WhatsApp. Faltam três pontos que mudam o desenho: o conector aceita só uma conexão de WhatsApp por projeto; não se sabe se a visibilidade do app publicado bloqueia o webhook; e o backend pausa quando acabam os créditos.

**Corrigido pela conferência** (vale sobre o texto da pesquisa):

- **Pesquisa dizia:** A fila do Supabase oferece pgmq_public.send/read/pop/archive/delete, e o id do item é usado em pgmq_public.archive/delete(queue_name, message_id). A pesquisa trata isso como o caminho para usar a fila no Lovable Cloud.
  **Correção:** O esquema pgmq_public não nasce com a extensão. O Supabase só o cria quando alguém liga a opção 'Expose Queues via PostgREST' no painel do Supabase ('Once enabled, Supabase creates and exposes a pgmq_public schema'), e o Lovable Cloud não dá acesso a esse painel. A extensão pgmq traz as funções do esquema pgmq, com outros nomes de parâmetro: pgmq.create(queue_name), pgmq.send(queue_name, msg jsonb, delay int default 0), pgmq.send_batch(queue_name, msgs jsonb[], delay), pgmq.read(queue_name, vt int, qty int), pgmq.pop(queue_name), pgmq.archive(queue_name, msg_id bigint), pgmq.delete(queue_name, msg_id bigint) e pgmq.set_vt(queue_name, msg_id, vt_offset). O read devolve msg_id, read_ct (quantas vezes o item já foi lido), enqueued_at, vt e message. A extensão exige Postgres 15.6.1.143 ou mais novo. Para chamar a fila da rota do app, é preciso uma função própria no esquema public, com REVOKE para anon, ou usar o pgmq direto no SQL do cron. Isto é dedução: o padrão do Lovable para isso não está documentado.
  **Fonte:** https://supabase.com/docs/guides/queues/quickstart ; https://supabase.com/docs/guides/queues/pgmq
- **Pesquisa dizia:** A doc do conector de WhatsApp do Lovable exige isso: 'The receiver must be published'.
  **Correção:** Essa frase não está na página. O que a página diz é 'Publish the app after Lovable builds the receiver' e '...a receiver that is not published receives nothing'. A conclusão continua certa: só o app publicado recebe. A página não menciona a prévia.
  **Fonte:** https://docs.lovable.dev/integrations/whatsapp.md

**Não confirmado:**

- Como o Job do Lovable roda por baixo e de onde vem o LOVABLE_CRON_SECRET. A página de Jobs não fala em pg_cron, pg_net, segredo nem em como o job chama uma rota. A busca não achou nada público: a única evidência é o arquivo gerado src/integrations/supabase/cron-auth.ts, que exige 'Authorization: Bearer', compara por SHA-256 com timingSafeEqual e devolve 500 sem o segredo e 401 com token errado.
- Onde roda o servidor do app. Há três indícios de Cloudflare Workers: o vite.config.ts diz 'nitro (build-only using cloudflare as a default target)', o src/server.ts exporta fetch(request, env, ctx) e a página de Logs chama os Server logs de 'Execution logs from your deployed server worker'. A página de hospedagem não cita Cloudflare nem limites de CPU, tempo ou tamanho do pedido. Os números do Cloudflare conferem com a doc dele (10 ms de CPU no Free; 30 s por padrão e até 5 min no Paid; 128 MB; waitUntil até 30 s; 50 ou 10.000 subrequests), mas não se sabe se valem para o Lovable.
- Que a edge function 'continua no ar mesmo sem publicar o app'. A página de publicação lista entre as causas de falha 'an edge function that couldn't be deployed', o que sugere que a edge é publicada junto com o app, e não na hora em que é escrita. Não está documentado.
- Que o remix não copia os arquivos do Storage. A página de remix não fala do Storage, das edge functions nem dos Jobs. Isso vem só do CLAUDE.md do projeto.
- Se os Jobs vão junto no remix e qual é o intervalo mínimo, a duração máxima e a quantidade máxima de Jobs no Lovable. A doc de Jobs não diz nenhum desses. O Supabase aceita de 1 a 59 segundos a partir do Postgres 15.1.1.61, mas não se sabe se o Lovable aceita.
- Qual plano do Supabase o Lovable Cloud usa: tempo total da edge de 150 s (Free) ou 400 s (pago).
- Se os segredos cadastrados à mão chegam ao process.env do servidor do app. A doc de Secrets diz 'injected into your project's Edge Functions and server-side integrations at runtime' e não cita process.env nem TanStack Start.
- O que o caminho /api/public significa. Ele aparece só como exemplo na doc de Payments, sem explicação.
- Se a URL de prévia (project--<id>-dev.lovable.app) recebe webhook de forma estável. A doc de Payments usa essa URL para os webhooks de teste (?env=sandbox). A doc de hospedagem só diz que os links de prévia compartilhados são só para ver e expiram em 7 dias.
- Se uma rota de servidor criada em src/ e subida pelo git é publicada igual às que o agente do Lovable cria. A página de publicação não diz se as rotas de servidor entram no retrato publicado.
- Se a rota de webhook conta no limite do plano Free: 1.000 pedidos por projeto a cada 10 s, válido para apps criados a partir de 13/05/2026 em TanStack Start. A doc define pedido de servidor só como 'a page load or a server-function call'.
- Se a proteção contra pedidos de outros sites (CSRF) deixa de fora as rotas de servidor. A doc do TanStack só documenta handlerType 'serverFn' e diz que rota de servidor serve para 'public APIs or endpoints that intentionally support cross-origin requests'. A dedução da pesquisa é coerente, mas não há frase explícita.

**Lacunas que importam para o desenho:**

- Conector de WhatsApp do Lovable: cada projeto aceita uma conexão só ('each project can use only one WhatsApp Business connection'), e só um projeto recebe as mensagens por vez ('Only one project receives incoming messages and delivery updates at a time'). Com esse conector, este projeto fica com um número de WhatsApp. A página não documenta o caminho do receptor, a assinatura, o formato da mensagem, o id da mensagem nem a mídia. Fonte: https://docs.lovable.dev/integrations/whatsapp.md
- Visibilidade do app publicado. Nas opções 'Workspace' (Business/Enterprise) e 'Invite only' (Free/Pro), o visitante precisa fazer login. A doc não diz se as rotas de servidor ficam de fora dessa trava. Se não ficarem, nenhum webhook chega. Até testar, o app tem de ficar 'Public'. Fonte: https://docs.lovable.dev/features/publish.md
- Pausa do backend. Quando acabam os créditos, 'apps that use the built-in backend (Cloud) pause'. Um limite de uso com bloqueio 'pauses the built-in backend' e 'cannot be woken up while the limit is triggered'. Enquanto isso, o webhook não grava e a fila não anda. Falta saber como cada gateway reenvia o que falhou e configurar o alerta de saldo baixo. Fontes: https://docs.lovable.dev/introduction/credits-and-usage.md e https://docs.lovable.dev/features/usage-limits-and-alerts.md
- Banco único. O modo Teste/Produção (Test/Live) foi aposentado em 23/10/2026, e cada projeto tem um banco só. Webhook de teste, mesmo pela URL de prévia, grava no banco real, então mensagem de teste precisa de marca. Fonte: https://docs.lovable.dev/features/environments.md
- Fila pgmq. Não existe fila de itens que falharam de vez nem limite automático de tentativas: o worker tem de usar o read_ct para desistir depois de N tentativas e mandar o item para o arquivo ou para uma tabela de erros. O pop apaga ao ler, então o item se perde se o processamento falhar (no máximo uma entrega). Para o envio, use read com tempo de invisibilidade e depois delete ou archive. Fonte: https://supabase.com/docs/guides/queues/pgmq
- pg_net (chamada HTTP feita pelo banco). A chamada não espera a resposta, só sai depois do commit, tem tempo limite padrão de 2.000 ms (o 5.000 é só o do exemplo), guarda a resposta em net._http_response por 6 horas e aguenta cerca de 200 pedidos por segundo. A doc não diz se ele tenta de novo. Se o cron disparar o worker por pg_net, a confirmação de envio tem de ser gravada pelo próprio worker. Fonte: https://supabase.com/docs/guides/database/extensions/pg_net
- Chave para o cron chamar uma edge function. A doc do Supabase manda guardar a URL e a chave secreta no vault, mandar a chave no cabeçalho 'apikey' (não a chave publishable), desligar verify_jwt e autenticar no próprio código. Ela avisa que 'Any role that can log in to your database can read the secret key while the request waits'. Este projeto usa as chaves novas (sb_publishable_ no .env), que não são JWT. O CLAUDE.md proíbe editar o supabase/config.toml, e a doc do Lovable não diz como ele liga o verify_jwt = false. Fontes: https://supabase.com/docs/guides/functions/schedule-functions e https://supabase.com/docs/guides/functions/auth-headers.md
- Token de cada conexão no vault. A doc não mostra como a rota do app lê o segredo decifrado (precisaria de uma função de banco que rode com permissão do dono e de REVOKE para anon e authenticated). O CLAUDE.md proíbe ler vault.* pelo query_database. Falta definir esse padrão antes de guardar tokens Z-API, Evolution e Meta por conexão.
- Mídia de saída. O Storage bloqueia buckets públicos por padrão em todos os planos ('Public storage buckets are blocked by default on all plans'). Para mandar áudio ou documento por URL, o caminho é uma URL assinada com validade, e falta conferir com cada gateway se ele aceita URL que expira ou se exige base64. Upload padrão de até 2 GB, ajustável até 5 GB. Fonte: https://docs.lovable.dev/features/storage.md
- Limites do servidor do app para receber mídia grande no webhook (tamanho do corpo, memória, CPU) não estão documentados pelo Lovable. A edge do Supabase também não informa limite de corpo. A recomendação da pesquisa continua valendo: o webhook grava só a referência e um passo da fila baixa o arquivo.
- Créditos. Os Run credits cobrem Cloud, IA e uso de conectores, com uma cota de 1 crédito por mês para conectores, além dos 20 de Cloud e 4 de IA. A doc do WhatsApp diz que a Meta cobra direto, fora dos créditos, mas não diz se a passagem pelo gateway de conectores do Lovable gasta crédito de conector. Fonte: https://docs.lovable.dev/introduction/credits-and-usage.md
- Logs. A janela vai até 5 dias e a página não diz se os Server logs mostram as rotas de servidor ou só as server functions. O monitoramento do projeto avisa por e-mail sobre falha de cron ('Failing cron jobs'), mas não cita webhook. Isso reforça a tabela própria de eventos de webhook com o payload bruto. Fontes: https://docs.lovable.dev/features/logs.md e https://docs.lovable.dev/features/project-monitoring.md

---
