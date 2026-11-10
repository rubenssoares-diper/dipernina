import { metadadosNina } from "@/lib/metadados";
import { createFileRoute } from "@tanstack/react-router";

import { redirecionarDaRaiz } from "./-sessao";

// / não tem tela: manda para /entrar, /sem-acesso, /onboarding ou /app conforme a sessão do
// Supabase, o membro da conta (o Eu) e o onboarding da empresa (spec de ligar as telas ao banco,
// 2.2). Roda só no navegador, onde a sessão está.
export const Route = createFileRoute("/")({
  head: () => metadadosNina("Início", "Nina, sua assistente de pré-vendas no WhatsApp."),
  ssr: false,
  beforeLoad: ({ context }) => redirecionarDaRaiz(context.queryClient),
});
