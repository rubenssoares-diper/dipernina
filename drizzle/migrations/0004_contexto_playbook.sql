alter table public.contexto_versoes add column if not exists playbook text not null default '';
alter table public.contexto_versoes add column if not exists playbook_regras jsonb not null default '{}'::jsonb;

CREATE OR REPLACE FUNCTION public.contexto_salvar(p_base bigint, p_mudancas jsonb, p_origem contexto_origem DEFAULT 'edicao'::contexto_origem)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
declare
  c_campos constant text[] := array['empresa_oferta', 'cliente_ideal', 'preco', 'diferenciais',
                                    'objecoes', 'quando_passar_humano', 'tom_voz', 'horario', 'playbook'];
  c_limite constant int := 2000;
  c_limite_playbook constant int := 12000;
  c_max_itens constant int := 50;
  v_eu uuid; v_origem public.contexto_origem := coalesce(p_origem, 'edicao');
  v_atual jsonb; v_base jsonb; v_novo jsonb; v_chave text; v_valor jsonb; v_item jsonb; v_itens jsonb;
  v_id bigint; v_numero int;
begin
  if not coalesce(public.eh_admin(), false) then
    raise exception using message = 'sem_acesso', errcode = 'P0001';
  end if;
  v_eu := public.membro_atual();
  if v_origem = 'restauracao' then raise exception using message = 'mudancas_invalidas', errcode = '22023'; end if;
  if p_mudancas is null or jsonb_typeof(p_mudancas) <> 'object' then
    raise exception using message = 'mudancas_invalidas', errcode = '22023';
  end if;

  for v_chave, v_valor in select k.key, k.value from jsonb_each(p_mudancas) k loop
    if v_chave = 'itens' then
      if jsonb_typeof(v_valor) <> 'array' then raise exception using message = 'mudancas_invalidas', errcode = '22023'; end if;
      if jsonb_array_length(v_valor) > c_max_itens then raise exception using message = 'limite_itens', errcode = 'P0001'; end if;
      v_itens := '[]'::jsonb;
      for v_item in select e.value from jsonb_array_elements(v_valor) e loop
        if jsonb_typeof(v_item) <> 'object'
           or jsonb_typeof(v_item -> 'pergunta') is distinct from 'string'
           or jsonb_typeof(v_item -> 'resposta') is distinct from 'string' then
          raise exception using message = 'mudancas_invalidas', errcode = '22023';
        end if;
        if char_length(v_item ->> 'pergunta') > c_limite or char_length(v_item ->> 'resposta') > c_limite then
          raise exception using message = 'limite_tamanho', errcode = 'P0001';
        end if;
        v_itens := v_itens || jsonb_build_array(jsonb_build_object('pergunta', v_item ->> 'pergunta', 'resposta', v_item ->> 'resposta'));
      end loop;
    elsif v_chave = 'playbook_regras' then
      if jsonb_typeof(v_valor) <> 'object' or char_length(v_valor::text) > 500 then
        raise exception using message = 'mudancas_invalidas', errcode = '22023';
      end if;
    elsif v_chave = any (c_campos) then
      if jsonb_typeof(v_valor) <> 'string' then raise exception using message = 'mudancas_invalidas', errcode = '22023'; end if;
      if char_length(v_valor #>> '{}') > (case when v_chave = 'playbook' then c_limite_playbook else c_limite end) then
        raise exception using message = 'limite_tamanho', errcode = 'P0001';
      end if;
    else
      raise exception using message = 'mudancas_invalidas', errcode = '22023';
    end if;
  end loop;

  perform pg_advisory_xact_lock(hashtext('nina.contexto'));
  select to_jsonb(cv) into v_atual from public.contexto_versoes cv order by cv.id desc limit 1;

  if p_base is null then
    if v_atual is not null then raise exception using message = 'contexto_mudou', errcode = 'P0001'; end if;
    v_base := '{}'::jsonb;
  else
    select to_jsonb(cv) into v_base from public.contexto_versoes cv where cv.id = p_base;
    if v_base is null then raise exception using message = 'nao_encontrado', errcode = 'P0001'; end if;
  end if;

  v_novo := jsonb_build_object('itens', coalesce(v_atual -> 'itens', '[]'::jsonb),
                               'playbook_regras', coalesce(v_atual -> 'playbook_regras', '{}'::jsonb));
  foreach v_chave in array c_campos loop
    v_novo := v_novo || jsonb_build_object(v_chave, coalesce(v_atual ->> v_chave, ''));
  end loop;

  for v_chave, v_valor in select k.key, k.value from jsonb_each(p_mudancas) k loop
    if v_chave = 'itens' then v_valor := v_itens; end if;
    if p_base is not null and v_valor = (v_base -> v_chave) then continue; end if;
    if p_base is not null and (v_base -> v_chave) is distinct from (v_atual -> v_chave) then
      raise exception using message = 'contexto_mudou', errcode = 'P0001';
    end if;
    v_novo := v_novo || jsonb_build_object(v_chave, v_valor);
  end loop;

  if v_atual is not null
     and v_novo = (select jsonb_object_agg(k.key, k.value) from jsonb_each(v_atual) k
                    where k.key = any (c_campos) or k.key in ('itens', 'playbook_regras')) then
    return jsonb_build_object('id', (v_atual ->> 'id')::bigint, 'numero', (v_atual ->> 'numero')::int);
  end if;

  insert into public.contexto_versoes (empresa_oferta, cliente_ideal, preco, diferenciais, objecoes,
                                       quando_passar_humano, tom_voz, horario, itens, playbook, playbook_regras, origem, criado_por)
  values (v_novo ->> 'empresa_oferta', v_novo ->> 'cliente_ideal', v_novo ->> 'preco',
          v_novo ->> 'diferenciais', v_novo ->> 'objecoes', v_novo ->> 'quando_passar_humano',
          v_novo ->> 'tom_voz', v_novo ->> 'horario', v_novo -> 'itens', v_novo ->> 'playbook',
          v_novo -> 'playbook_regras', v_origem, v_eu)
  returning id, numero into v_id, v_numero;
  return jsonb_build_object('id', v_id, 'numero', v_numero);
end;
$function$;

CREATE OR REPLACE FUNCTION public.contexto_restaurar(p_versao bigint)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
declare
  v_eu uuid; v_alvo public.contexto_versoes%rowtype; v_atual bigint; v_numero int; v_id bigint;
begin
  if not coalesce(public.eh_admin(), false) then
    raise exception using message = 'sem_acesso', errcode = 'P0001';
  end if;
  v_eu := public.membro_atual();
  perform pg_advisory_xact_lock(hashtext('nina.contexto'));
  select cv.* into v_alvo from public.contexto_versoes cv where cv.id = p_versao;
  if not found then raise exception using message = 'nao_encontrado', errcode = 'P0001'; end if;
  select cv.id, cv.numero into v_atual, v_numero from public.contexto_versoes cv order by cv.id desc limit 1;
  if v_atual = p_versao then return jsonb_build_object('id', v_atual, 'numero', v_numero); end if;
  insert into public.contexto_versoes (empresa_oferta, cliente_ideal, preco, diferenciais, objecoes,
                                       quando_passar_humano, tom_voz, horario, itens, playbook, playbook_regras,
                                       origem, criado_por, restaurada_de)
  values (v_alvo.empresa_oferta, v_alvo.cliente_ideal, v_alvo.preco, v_alvo.diferenciais,
          v_alvo.objecoes, v_alvo.quando_passar_humano, v_alvo.tom_voz, v_alvo.horario,
          v_alvo.itens, v_alvo.playbook, v_alvo.playbook_regras, 'restauracao', v_eu, v_alvo.id)
  returning id, numero into v_id, v_numero;
  return jsonb_build_object('id', v_id, 'numero', v_numero);
end;
$function$;