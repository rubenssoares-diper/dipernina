# Follow-up automático

- Gatilho: a última mensagem da conversa é da Nina e o lead não respondeu.
- 7 tentativas (padrão 2h, 6h, 1d, 2d, 4d, 5d, 7d), só seg–sex, 8h–19h (horário de Brasília), alternando manhã/almoço/fim da tarde.
- Recomeça do zero quando o lead responde (gatilho no banco). Para quando o lead pede para parar, a etapa é Ganho/Perdido ou a equipe assume.
- Dentro da janela de 24 h (ou em Z-API/Evolution), a Nina escreve a partir do texto-base da tentativa. Fora dela, na Zernio, vai o modelo aprovado pela Meta sem mudança; sem modelo aprovado, a tentativa é pulada.
- Configuração: cartão "Follow-up automático" (admin). Mudar o texto de uma tentativa exige nova aprovação.
- O ciclo do worker passa pelo follow-up; o relógio de hora em hora acorda o motor quando há tentativa vencida, então o envio pode atrasar até ~1 h.
- Código: `src/features/mensageria/nucleo/followup.ts` (regras puras, testadas), `followup.server.ts` (passada), `gateways/zernio/templates.server.ts`, `followup-config.server.ts`.
