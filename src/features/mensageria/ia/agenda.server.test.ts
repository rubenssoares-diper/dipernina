import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { consultarAgenda } from "./agenda.server";

const request = vi.fn<typeof fetch>();
beforeEach(() => {
  vi.stubEnv("LOVABLE_API_KEY", "test-gateway");
  vi.stubEnv("GOOGLE_CALENDAR_API_KEY", "test-calendar");
  vi.stubGlobal("fetch", request);
  vi.spyOn(Date, "now").mockReturnValue(Date.parse("2026-11-10T06:00:00-03:00"));
  request.mockReset();
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe("consulta protegida da agenda", () => {
  it("consulta somente free/busy da agenda principal sem criar eventos nem expor detalhes", async () => {
    request.mockResolvedValue(new Response(JSON.stringify({ calendars: { primary: { busy: [
      { start: "2026-11-10T09:00:00-03:00", end: "2026-11-10T10:00:00-03:00" },
    ], summary: "privado" } } })));
    const result = await consultarAgenda({});
    expect(request).toHaveBeenCalledTimes(1);
    expect(request.mock.calls[0]?.[0]).toBe("https://connector-gateway.lovable.dev/google_calendar/calendar/v3/freeBusy");
    const body = JSON.parse(String(request.mock.calls[0]?.[1]?.body));
    expect(body).toEqual({ timeMin: "2026-11-10T12:00:00.000Z", timeMax: "2026-11-15T09:00:00.000Z", timeZone: "America/Sao_Paulo", items: [{ id: "primary" }] });
    expect(result).toMatchObject({ ok: true, reservado: false, horarios: [{ inicio: "2026-11-10T10:00:00-03:00" }, { inicio: "2026-11-10T12:00:00-03:00" }] });
    expect(JSON.stringify(result)).not.toContain("privado");
  });
  it("sem conexão não consulta nem sugere horários", async () => {
    vi.stubEnv("GOOGLE_CALENDAR_API_KEY", "");
    expect(await consultarAgenda({})).toMatchObject({ erro: "agenda_nao_conectada" });
    expect(request).not.toHaveBeenCalled();
  });
  it("erro HTTP preserva status e nunca é interpretado como agenda livre", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    request.mockResolvedValue(new Response('{"error":{"errors":[{"reason":"forbidden"}]}}', { status: 403 }));
    expect(await consultarAgenda({})).toMatchObject({ erro: "agenda_indisponivel", status: 403 });
  });
  it("erro por calendário mesmo com HTTP 200 não retorna disponibilidade", async () => {
    request.mockResolvedValue(new Response(JSON.stringify({ calendars: { primary: { busy: [], errors: [{ reason: "notFound" }] } } })));
    expect(await consultarAgenda({})).toMatchObject({ erro: "agenda_resposta_invalida" });
  });
  it("resposta ausente ou intervalos inválidos não liberam agenda", async () => {
    request.mockResolvedValue(new Response('{"calendars":{}}'));
    expect(await consultarAgenda({})).toMatchObject({ erro: "agenda_resposta_invalida" });
    request.mockResolvedValue(new Response(JSON.stringify({ calendars: { primary: { busy: [{ start: "2026-11-10T11:00:00-03:00", end: "2026-11-10T10:00:00-03:00" }] } } })));
    expect(await consultarAgenda({})).toMatchObject({ erro: "agenda_consulta_interrompida" });
  });
  it("data inválida não chega ao Google", async () => {
    expect(await consultarAgenda({ data_minima: "2026-02-30" })).toMatchObject({ erro: "data_agenda_invalida" });
    expect(request).not.toHaveBeenCalled();
  });
  it("usa sinal de cancelamento e tempo limite para não prender a rodada", async () => {
    const controller = new AbortController();
    controller.abort();
    request.mockImplementation(async (_url, options) => {
      expect(options?.signal?.aborted).toBe(true);
      throw new DOMException("Abort", "AbortError");
    });
    expect(await consultarAgenda({}, controller.signal)).toMatchObject({ erro: "agenda_consulta_interrompida" });
  });
});