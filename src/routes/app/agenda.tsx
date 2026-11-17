import { metadadosNina } from "@/lib/metadados";
import { createFileRoute } from "@tanstack/react-router";

import { CarregandoArea, ESPERA_ESQUELETO_MS } from "@/features/plataforma/AreaVazia";
import { TelaAgenda } from "@/features/plataforma/agenda/TelaAgenda";

export const Route = createFileRoute("/app/agenda")({
  head: () => metadadosNina("Agenda", "Reuniões com leads, horários livres e ocupados do Google Agenda na Nina."),
  component: TelaAgenda,
  pendingComponent: () => <CarregandoArea area="agenda" />,
  pendingMs: ESPERA_ESQUELETO_MS,
  pendingMinMs: 0,
});
