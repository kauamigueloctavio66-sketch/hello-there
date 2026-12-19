CREATE OR REPLACE FUNCTION public.inappi_save_category_draw(p_draw_id uuid,p_title text,p_status text,p_prizes jsonb) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_id uuid; v_target uuid:=NULLIF(p_draw_id,'00000000-0000-0000-0000-000000000000'::uuid); v_cat text; v_cfg jsonb; v_limit integer; v_count integer;
BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'Acesso não autorizado.'; END IF;
 IF char_length(btrim(p_title)) NOT BETWEEN 2 AND 120 OR p_status NOT IN ('active','inactive') THEN RAISE EXCEPTION 'Configuração inválida.'; END IF;
 IF v_target IS NOT NULL THEN PERFORM id FROM public.game_state WHERE draw_id=v_target FOR UPDATE; END IF;
 FOREACH v_cat IN ARRAY ARRAY['horizontal','vertical','full'] LOOP
 v_cfg:=p_prizes->v_cat; v_limit:=CASE WHEN (v_cfg->>'multiple')::boolean THEN (v_cfg->>'limit')::integer ELSE 1 END;
 IF v_cfg IS NULL OR v_cfg->>'title' IS NULL OR char_length(btrim(v_cfg->>'title')) NOT BETWEEN 2 AND 160 OR v_limit IS NULL OR v_limit NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'Preencha as três categorias.'; END IF;
 SELECT count(*) INTO v_count FROM public.inappi_awards a JOIN public.game_state g ON g.draw_id=a.draw_id AND g.round=a.round WHERE a.draw_id=v_target AND a.category=v_cat;
 IF v_limit<v_count THEN RAISE EXCEPTION 'O limite não pode ser menor que as premiações já registradas.'; END IF;
 END LOOP;
 v_id:=public.inappi_save_draw(v_target,p_title,p_prizes->'horizontal'->>'title','horizontal',p_status,(p_prizes->'horizontal'->>'multiple')::boolean,CASE WHEN (p_prizes->'horizontal'->>'multiple')::boolean THEN greatest(2,(p_prizes->'horizontal'->>'limit')::integer) ELSE 1 END);
 UPDATE public.inappi_draws SET category_prizes=p_prizes WHERE id=v_id;
 RETURN v_id;
END; $$;