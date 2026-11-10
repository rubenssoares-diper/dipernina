# Sugestões de reunião pelo Google Agenda

## Decisões
Nina mantém seu nome. Consulta a agenda principal conectada, no horário de Brasília. Reuniões de 60 minutos, segunda a sexta, integralmente entre 9h e 19h, antecedência mínima de três horas, horizonte máximo de cinco dias corridos a partir da consulta. Oferece até dois horários no primeiro dia disponível, preferindo manhã e tarde. Se recusados, consulta a partir do próximo dia, sem estender o horizonte. Sem reservas, criação de eventos, Meet, notificações ou mudanças no banco nesta etapa. Falhas nunca significam agenda livre.

## Contratos
`selecionarHorarios({ agora, ocupados, dataMinima? })` retorna até duas opções com início, fim, período e data local. `consultarAgenda({ data_minima? }, signal?)` consulta exclusivamente free/busy e retorna opções ou erro orientado; nunca retorna títulos, participantes ou detalhes de eventos. Datas inválidas e períodos de ocupação incompletos são recusados. A ferramenta existente de respostas continua sendo a única saída ao lead.

## Tarefas e aceite
| Etapa | Arquivos | Aceite |
| --- | --- | --- |
| Fundação | `src/features/mensageria/ia/agenda.ts`, `agenda.test.ts` | Valores concretos: 60 minutos, dias úteis, 9h–19h, três horas, cinco dias, manhã/tarde, próximo dia, conflito integral/all-day e mais de 1.000 intervalos. |
| Construção | `agenda.server.ts`, `agenda.server.test.ts`, `ferramentas.server.ts`, `instrucoes.ts` | API free/busy com timeout/abort; falha fechada; só horários livres chegam à IA; nenhum evento criado. |
| Verificação | `responder.test.ts`, `CLAUDE.md`, `AGENTS.md` | Ciclo consulta → resultado para IA → resposta → auditoria passa; agenda real consultada sem escrita; pré-requisitos de remix documentados. |

## Execução e detalhes técnicos
Seleção pura precede a integração; verificação dos acessos e inspeção dos testes são independentes. Sessão principal faz chamadas ao serviço. Revisão local cobre seleção, erros e integração. A nova ferramenta fica no caminho server-only já usado pelo worker autorizado; nenhuma rota pública nova. O Google recebe somente a janela e `primary`; a IA recebe somente sugestões. Credenciais são lidas na execução server-only e não passam ao navegador. Grade de inícios de meia em meia hora; uma reunião da manhã termina até 12h, uma da tarde começa a partir de 12h.

## Verificação
- 117 testes passaram: 15 seleção, 7 acesso/erros/cancelamento e 95 regressões do ciclo de atendimento, incluindo consulta → opções para IA → resposta → auditoria.
- Consulta real pelo código do app ao Google Agenda funcionou, sem eventos criados nem detalhes de compromissos retornados.
- Dois agentes de revisão somente leitura conferiram as regras puras; três casos de borda encontrados na primeira revisão foram reproduzidos, corrigidos e aprovados na segunda.
- Prévia aberta com a conta do solicitante: WhatsApp conectado, cérebro ativo, onboarding concluído, sem erros de página.
- Sessão principal revisou a integração server-side. Os agentes não acessaram serviço externo nem código server-side. A ferramenta disponível não oferece workflows nem seleção exata de modelo/effort; revisão executada com dois agentes `capable` sequenciais.
- Falta teste real de ponta a ponta pelo WhatsApp, depois de publicar e com mensagem do solicitante em contato de teste; não houve envio a leads existentes.