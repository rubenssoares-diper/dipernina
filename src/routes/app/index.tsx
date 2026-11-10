import { metadadosNina } from "@/lib/metadados";
import { createFileRoute, redirect } from "@tanstack/react-router";

// /app sozinho abre a primeira área do menu.
export const Route = createFileRoute("/app/")({
  head: () => metadadosNina("Plataforma", "Acesse suas conversas e leads na plataforma Nina."),
  beforeLoad: () => {
    throw redirect({ to: "/app/chat", replace: true });
  },
});
