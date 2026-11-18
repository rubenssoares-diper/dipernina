<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Login

- O acesso é só e-mail e senha (Supabase Auth do Lovable Cloud), sem tabela de perfil nesta fase. As telas são as do onboarding da Nina, desenhadas no quadro de design: `/entrar` e `/criar-conta`, em `src/features/conta/`. Não crie outra tela de login (`/auth`) nem a pasta `src/routes/_authenticated/`.
- As rotas protegidas (`/onboarding` e `/app/*`) conferem a sessão no `beforeLoad` com `exigirAcesso` e `exigirOnboardingAberto`, de `src/routes/-sessao.ts`. A rota `/` não tem tela: `redirecionarDaRaiz` manda para entrar, sem acesso, onboarding ou plataforma.
- Ouvintes de sessão: o `__root.tsx` avisa o roteador quando alguém entra ou sai, e a plataforma (`src/features/plataforma/Layout.tsx`) acompanha a troca de conta para o nome e o e-mail do topo. Não acrescente outro ouvinte sem necessidade.
- Toda mensagem de erro de login passa pelo tradutor `traduzirErroConta`, de `src/features/conta/erros.ts`: o backend responde em inglês e o usuário só vê português, com a indicação do campo a corrigir.

## Calendar integration

- Nina's lead-facing availability uses free/busy only inside the server-only messaging tool; the admin-only Agenda tab (`src/features/agenda/`) reads events but returns non-lead events only as busy blocks and edits only lead meetings (marked with a private extended property); this keeps personal events private and rules testable in `regras.ts`.
- Calendar failures must not produce availability, and suggestions must never create or confirm bookings; this prevents false availability and accidental reservations.
- Content routes define their own head metadata through the shared metadata helper; this keeps page titles and social descriptions specific without duplicating metadata construction.

- Follow-up scheduling rules stay in the pure module `nucleo/followup.ts` and sending runs inside the existing worker cycle; this keeps timing rules testable and reuses the single send path.
- Team handoff alerts run in the worker cycle (src/features/mensageria/avisos/), claimed per conversation via conversas.aviso_equipe_em, and always use the approved Meta template so they arrive outside the 24h window.
- Nina's conduction playbook (text + rules) is stored per Contexto version and injected via the pure module mensageria/ia/playbook.ts; keeps conduction rules versioned and testable.
