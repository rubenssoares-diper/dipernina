// Funções do cartão "Avisos para a equipe" (aba Equipe, só admin).
import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const lerAviso = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { lerAvisoLogica } = await import("./avisos-config.server");
    return lerAvisoLogica({ supabase: context.supabase, userId: context.userId });
  });

export const pedirAprovacaoAviso = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { pedirAprovacaoAvisoLogica } = await import("./avisos-config.server");
    return pedirAprovacaoAvisoLogica({ supabase: context.supabase, userId: context.userId });
  });
