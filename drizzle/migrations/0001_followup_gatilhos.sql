alter table public.conversas add column if not exists followup_ultimo_em timestamptz;

create or replace function public.tg_followup_lead_respondeu()
returns trigger language plpgsql security definer set search_path to '' as $$
begin
  if new.ultima_do_lead_em is distinct from old.ultima_do_lead_em
     and new.ultima_do_lead_em is not null then
    new.followup_tentativa := 0;
    new.followup_proximo_em := null;
    new.followup_ultimo_em := null;
  end if;
  return new;
end;
$$;
revoke execute on function public.tg_followup_lead_respondeu() from public, anon, authenticated;

drop trigger if exists conversas_followup_lead on public.conversas;
create trigger conversas_followup_lead before update on public.conversas
  for each row execute function public.tg_followup_lead_respondeu();

create or replace function public.tg_followup_pediu_parar()
returns trigger language plpgsql security definer set search_path to '' as $$
begin
  if new.direcao = 'entrada' and new.texto is not null
     and lower(new.texto) ~ '(^|[^a-z])(pare|parar|para de|sair|remover|me remova|descadastr|nao quero|não quero|nao tenho interesse|não tenho interesse|sem interesse|nao me mande|não me mande|stop)([^a-z]|$)' then
    update public.conversas set followup_parado_em = now()
     where id = new.conversa_id and followup_parado_em is null;
  end if;
  return new;
end;
$$;
revoke execute on function public.tg_followup_pediu_parar() from public, anon, authenticated;

drop trigger if exists mensagens_followup_parar on public.mensagens;
create trigger mensagens_followup_parar after insert on public.mensagens
  for each row execute function public.tg_followup_pediu_parar();

create or replace function public.manutencao_nina()
returns void language plpgsql security definer set search_path to '' as $$
begin
  delete from public.eventos_webhook e
   where e.recebido_em < now() - interval '30 days';
  if exists (select 1 from public.configuracao cf where cf.id = 1 and cf.followup_ativo)
     and exists (select 1 from public.conversas c
                 where c.followup_proximo_em <= now() and c.followup_parado_em is null) then
    perform public.acordar_motor(false);
  end if;
end;
$$;