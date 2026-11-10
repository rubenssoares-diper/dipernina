import { createServerOnlyFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  ANTECEDENCIA_MS, HORIZONTE_MS, FUSO_AGENDA, dataValida,
  selecionarHorarios, type EntradaAgenda, type ResultadoAgenda,
} from "./agenda";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/google_calendar/calendar/v3";
const esquema = z.object({
  calendars: z.object({
    primary: z.object({
      errors: z.array(z.object({ reason: z.string().optional() })).optional(),
      busy: z.array(z.object({ start: z.string().datetime({ offset: true }), end: z.string().datetime({ offset: true }) })),
    }),
  }),
});

// Called only by the existing authorized messaging worker tool; no new public endpoint.
export const consultarAgenda = createServerOnlyFn(async (
  entrada: EntradaAgenda,
  signal?: AbortSignal,
): Promise<ResultadoAgenda> => {
  if (entrada.data_minima !== undefined && !dataValida(entrada.data_minima)) {
    return { erro: "data_agenda_invalida", orientacao: "Use uma data real no formato AAAA-MM-DD." };
  }
  const apiKey = process.env["LOVABLE_API_KEY"];
  const calendarKey = process.env["GOOGLE_CALENDAR_API_KEY"];
  if (!apiKey || !calendarKey) {
    return { erro: "agenda_nao_conectada", orientacao: "Não sugira horários. Avise que precisa confirmar a disponibilidade com a equipe." };
  }
  const agora = Date.now();
  try {
    const response = await fetch(`${GATEWAY_URL}/freeBusy`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "X-Connection-Api-Key": calendarKey,
        "Content-Type": "application/json",
      },
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(8000)]) : AbortSignal.timeout(8000),
      body: JSON.stringify({
        timeMin: new Date(agora + ANTECEDENCIA_MS).toISOString(),
        timeMax: new Date(agora + HORIZONTE_MS).toISOString(),
        timeZone: FUSO_AGENDA,
        items: [{ id: "primary" }],
      }),
    });
    if (!response.ok) {
      const body = await response.text();
      // Log only the provider's diagnostic fields, never events, IDs or credentials.
      let reason = "resposta_nao_json";
      try {
        const diagnostic = JSON.parse(body) as { type?: unknown; error?: { errors?: { reason?: unknown }[] } };
        const raw = diagnostic.error?.errors?.[0]?.reason ?? diagnostic.type;
        if (typeof raw === "string" && /^[a-zA-Z_]{1,80}$/.test(raw)) reason = raw;
      } catch { /* no raw response in logs */ }
      console.error("Google Agenda: consulta falhou", { status: response.status, reason });
      return { erro: "agenda_indisponivel", status: response.status, orientacao: "A consulta à agenda falhou. Não invente horários nem diga que a agenda está livre; encaminhe para a equipe confirmar." };
    }
    const parsed = esquema.safeParse(await response.json());
    if (!parsed.success || parsed.data.calendars.primary.errors?.length) {
      return { erro: "agenda_resposta_invalida", orientacao: "Não foi possível confirmar a disponibilidade. Não sugira horários; peça ajuda à equipe." };
    }
    return {
      ok: true,
      horarios: selecionarHorarios({ agora, ocupados: parsed.data.calendars.primary.busy, dataMinima: entrada.data_minima }),
      fuso: FUSO_AGENDA,
      reservado: false,
      consultado_em: new Date(agora).toISOString(),
    };
  } catch {
    return { erro: "agenda_consulta_interrompida", orientacao: "Não foi possível consultar a agenda agora. Não sugira horários sem confirmação; peça ajuda à equipe." };
  }
});