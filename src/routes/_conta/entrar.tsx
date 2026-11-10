import { metadadosNina } from "@/lib/metadados";
import { createFileRoute } from "@tanstack/react-router";

import { Entrar } from "@/features/conta";

export const Route = createFileRoute("/_conta/entrar")({
  head: () => metadadosNina("Entrar", "Entre na Nina para acompanhar o atendimento dos seus leads."),
  component: Entrar,
});
