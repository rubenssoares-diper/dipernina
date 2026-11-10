alter table public.configuracao
  add column if not exists followup_ativo boolean not null default false,
  add column if not exists followup_passos jsonb not null default '[
    {"atraso_min":120,"texto":"Oi {{nome}}! Conseguiu ver minha última mensagem? Fico à disposição para continuar.","template_nome":null,"template_status":null},
    {"atraso_min":360,"texto":"{{nome}}, passando para saber se ficou alguma dúvida. Posso te ajudar com algo?","template_nome":null,"template_status":null},
    {"atraso_min":1440,"texto":"Olá {{nome}}, tudo bem? Quero entender se ainda faz sentido conversarmos sobre isso.","template_nome":null,"template_status":null},
    {"atraso_min":2880,"texto":"{{nome}}, separei um tempinho para você. Quer que eu sugira um horário para conversarmos?","template_nome":null,"template_status":null},
    {"atraso_min":5760,"texto":"Oi {{nome}}! Sei que a rotina é corrida. Quando for um bom momento, é só me responder por aqui.","template_nome":null,"template_status":null},
    {"atraso_min":7200,"texto":"{{nome}}, ainda posso te ajudar? Se preferir, me diga o melhor dia e horário para falarmos.","template_nome":null,"template_status":null},
    {"atraso_min":10080,"texto":"Olá {{nome}}, esta é minha última mensagem por agora. Se quiser retomar, estou por aqui.","template_nome":null,"template_status":null}
  ]'::jsonb;

alter table public.conversas
  add column if not exists followup_tentativa integer not null default 0,
  add column if not exists followup_proximo_em timestamptz,
  add column if not exists followup_parado_em timestamptz;

alter table public.rodadas
  add column if not exists followup_tentativa integer;

create index if not exists conversas_followup_proximo_idx
  on public.conversas (followup_proximo_em) where followup_proximo_em is not null;