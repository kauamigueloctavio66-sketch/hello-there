ALTER TABLE public.inappi_draws ADD COLUMN category_prizes jsonb;
UPDATE public.inappi_draws SET category_prizes = jsonb_build_object('horizontal',jsonb_build_object('title',prize_title,'multiple',allow_multiple_winners,'limit',winner_limit),'vertical',jsonb_build_object('title',prize_title,'multiple',allow_multiple_winners,'limit',winner_limit),'full',jsonb_build_object('title',prize_title,'multiple',allow_multiple_winners,'limit',winner_limit));
COMMENT ON COLUMN public.inappi_draws.category_prizes IS 'Independent category prizes. Legacy prize fields retained for compatibility.';
CREATE TABLE public.inappi_participant_credentials (participant_id uuid PRIMARY KEY REFERENCES public.inappi_participants(id) ON DELETE RESTRICT, cpf_hash text UNIQUE NOT NULL, cpf_encrypted text NOT NULL, cpf_last4 text NOT NULL, recovery_hash text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.inappi_participant_credentials TO service_role;
REVOKE ALL ON public.inappi_participant_credentials FROM anon, authenticated;
ALTER TABLE public.inappi_participant_credentials ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.inappi_awards (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), participant_id uuid NOT NULL REFERENCES public.inappi_participants(id) ON DELETE RESTRICT, card_id uuid NOT NULL, draw_id uuid NOT NULL REFERENCES public.inappi_draws(id) ON DELETE RESTRICT, round integer NOT NULL, category text NOT NULL CHECK(category IN ('horizontal','vertical','full')), prize_title text NOT NULL, participant_name text NOT NULL, card_numbers integer[] NOT NULL, drawn_numbers integer[] NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(draw_id,round,category,card_id));
CREATE INDEX inappi_awards_participant_idx ON public.inappi_awards(participant_id,created_at DESC);
CREATE INDEX inappi_awards_draw_idx ON public.inappi_awards(draw_id,round,category);
CREATE INDEX inappi_awards_card_idx ON public.inappi_awards(card_id);
GRANT ALL ON public.inappi_awards TO service_role;
GRANT SELECT ON public.inappi_awards TO authenticated;
ALTER TABLE public.inappi_awards ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Participant and admin read awards" ON public.inappi_awards FOR SELECT TO authenticated USING(participant_id IN (SELECT id FROM public.inappi_participants WHERE auth_user_id=(SELECT auth.uid())) OR (SELECT public.has_role((SELECT auth.uid()),'admin')));
CREATE FUNCTION public.inappi_register_cpf(p_profile jsonb,p_cpf_hash text,p_cpf_encrypted text,p_cpf_last4 text,p_recovery_hash text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_id uuid;
BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'Acesso não autorizado.'; END IF;
 IF NOT COALESCE((p_profile->>'privacyConsent')::boolean,false) THEN RAISE EXCEPTION 'Consentimento obrigatório.'; END IF;
 IF COALESCE((p_profile->>'isMinor')::boolean,false) AND NOT COALESCE((p_profile->>'guardianConsent')::boolean,false) THEN RAISE EXCEPTION 'Autorização do responsável obrigatória.'; END IF;
 INSERT INTO public.inappi_participants(auth_user_id,full_name,address,phone,is_minor,privacy_consent_at,guardian_name,guardian_phone,guardian_consent_at) VALUES(gen_random_uuid(),btrim(p_profile->>'fullName'),btrim(p_profile->>'address'),btrim(p_profile->>'phone'),(p_profile->>'isMinor')::boolean,now(),CASE WHEN (p_profile->>'isMinor')::boolean THEN btrim(p_profile->>'guardianName') END,CASE WHEN (p_profile->>'isMinor')::boolean THEN btrim(p_profile->>'guardianPhone') END,CASE WHEN (p_profile->>'isMinor')::boolean THEN now() END) RETURNING id INTO v_id;
 INSERT INTO public.inappi_participant_credentials(participant_id,cpf_hash,cpf_encrypted,cpf_last4,recovery_hash) VALUES(v_id,p_cpf_hash,p_cpf_encrypted,p_cpf_last4,p_recovery_hash);
 RETURN v_id;
END; $$;
REVOKE ALL ON FUNCTION public.inappi_register_cpf(jsonb,text,text,text,text) FROM PUBLIC,anon,authenticated; GRANT EXECUTE ON FUNCTION public.inappi_register_cpf(jsonb,text,text,text,text) TO service_role;
CREATE FUNCTION public.inappi_join_registered_draw(p_participant_id uuid,p_draw_id uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_person public.inappi_participants%ROWTYPE; v_id uuid; v_grid integer[] := array_fill(0,ARRAY[25]); v_pool integer[]; v_col integer; v_row integer;
BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'Acesso não autorizado.'; END IF;
 PERFORM id FROM public.game_state WHERE draw_id=p_draw_id FOR UPDATE;
 IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM public.inappi_draws WHERE id=p_draw_id AND status='active') THEN RAISE EXCEPTION 'Escolha um sorteio ativo.'; END IF;
 SELECT * INTO v_person FROM public.inappi_participants WHERE id=p_participant_id;
 IF v_person.id IS NULL THEN RAISE EXCEPTION 'Cadastro não encontrado.'; END IF;
 SELECT id INTO v_id FROM public.cards WHERE participant_id=p_participant_id AND draw_id=p_draw_id;
 IF v_id IS NOT NULL THEN RETURN v_id; END IF;
 INSERT INTO public.inappi_participations(participant_id,draw_id) VALUES(p_participant_id,p_draw_id) ON CONFLICT(participant_id,draw_id) DO NOTHING;
 FOR v_col IN 0..4 LOOP
 SELECT array_agg(n ORDER BY random()) INTO v_pool FROM generate_series(v_col*15+1,v_col*15+15) n;
 FOR v_row IN 0..4 LOOP v_grid[v_row*5+v_col+1] := v_pool[v_row+1]; END LOOP;
 END LOOP;
 v_grid[13]:=0;
 INSERT INTO public.cards(name,numbers,participant_id,draw_id) VALUES(left(v_person.full_name,60),v_grid,p_participant_id,p_draw_id) RETURNING id INTO v_id;
 RETURN v_id;
END; $$;
REVOKE ALL ON FUNCTION public.inappi_join_registered_draw(uuid,uuid) FROM PUBLIC,anon,authenticated; GRANT EXECUTE ON FUNCTION public.inappi_join_registered_draw(uuid,uuid) TO service_role;
CREATE FUNCTION public.inappi_card_wins(p_card integer[],p_category text,p_called integer[]) RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path=public AS $$
DECLARE i integer; j integer; v_ok boolean;
BEGIN
 IF cardinality(p_card) IS DISTINCT FROM 25 THEN RETURN false; END IF;
 IF p_category='full' THEN RETURN NOT EXISTS(SELECT 1 FROM unnest(p_card) n WHERE n<>0 AND NOT(n=ANY(p_called))); END IF;
 IF p_category NOT IN ('horizontal','vertical') THEN RETURN false; END IF;
 FOR i IN 0..4 LOOP v_ok:=true; FOR j IN 0..4 LOOP
 IF p_card[CASE WHEN p_category='horizontal' THEN i*5+j+1 ELSE j*5+i+1 END]<>0 AND NOT(p_card[CASE WHEN p_category='horizontal' THEN i*5+j+1 ELSE j*5+i+1 END]=ANY(p_called)) THEN v_ok:=false; END IF;
 END LOOP; IF v_ok THEN RETURN true; END IF; END LOOP;
 RETURN false;
END; $$;
REVOKE ALL ON FUNCTION public.inappi_card_wins(integer[],text,integer[]) FROM PUBLIC,anon,authenticated; GRANT EXECUTE ON FUNCTION public.inappi_card_wins(integer[],text,integer[]) TO service_role;
CREATE FUNCTION public.inappi_save_category_draw(p_draw_id uuid,p_title text,p_status text,p_prizes jsonb) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_id uuid; v_cat text; v_cfg jsonb; v_limit integer; v_count integer;
BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'Acesso não autorizado.'; END IF;
 IF char_length(btrim(p_title)) NOT BETWEEN 2 AND 120 OR p_status NOT IN ('active','inactive') THEN RAISE EXCEPTION 'Configuração inválida.'; END IF;
 IF p_draw_id IS NOT NULL THEN PERFORM id FROM public.game_state WHERE draw_id=p_draw_id FOR UPDATE; END IF;
 FOREACH v_cat IN ARRAY ARRAY['horizontal','vertical','full'] LOOP
 v_cfg:=p_prizes->v_cat; v_limit:=CASE WHEN (v_cfg->>'multiple')::boolean THEN (v_cfg->>'limit')::integer ELSE 1 END;
 IF v_cfg IS NULL OR char_length(btrim(v_cfg->>'title')) NOT BETWEEN 2 AND 160 OR v_limit IS NULL OR v_limit NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'Preencha as três categorias.'; END IF;
 SELECT count(*) INTO v_count FROM public.inappi_awards a JOIN public.game_state g ON g.draw_id=a.draw_id AND g.round=a.round WHERE a.draw_id=p_draw_id AND a.category=v_cat;
 IF v_limit<v_count THEN RAISE EXCEPTION 'O limite não pode ser menor que as premiações já registradas.'; END IF;
 END LOOP;
 v_id:=public.inappi_save_draw(p_draw_id,p_title,p_prizes->'horizontal'->>'title','horizontal',p_status,(p_prizes->'horizontal'->>'multiple')::boolean,(p_prizes->'horizontal'->>'limit')::integer);
 UPDATE public.inappi_draws SET category_prizes=p_prizes WHERE id=v_id;
 RETURN v_id;
END; $$;
REVOKE ALL ON FUNCTION public.inappi_save_category_draw(uuid,text,text,jsonb) FROM PUBLIC,anon,authenticated; GRANT EXECUTE ON FUNCTION public.inappi_save_category_draw(uuid,text,text,jsonb) TO service_role;
CREATE FUNCTION public.inappi_confirm_award(p_draw_id uuid,p_card_id uuid,p_category text,p_round integer) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_state public.game_state%ROWTYPE; v_card public.cards%ROWTYPE; v_cfg jsonb; v_limit integer; v_id uuid;
BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'Acesso não autorizado.'; END IF;
 SELECT * INTO v_state FROM public.game_state WHERE draw_id=p_draw_id FOR UPDATE;
 IF v_state.id IS NULL OR v_state.round<>p_round THEN RAISE EXCEPTION 'A rodada mudou. Atualize o painel.'; END IF;
 SELECT category_prizes->p_category INTO v_cfg FROM public.inappi_draws WHERE id=p_draw_id;
 IF v_cfg IS NULL OR p_category NOT IN ('horizontal','vertical','full') THEN RAISE EXCEPTION 'Categoria inválida.'; END IF;
 SELECT * INTO v_card FROM public.cards WHERE id=p_card_id AND draw_id=p_draw_id;
 IF v_card.id IS NULL OR v_card.participant_id IS NULL OR NOT public.inappi_card_wins(v_card.numbers,p_category,v_state.numbers) THEN RAISE EXCEPTION 'A cartela ainda não completou esta categoria.'; END IF;
 IF EXISTS(SELECT 1 FROM public.inappi_awards WHERE draw_id=p_draw_id AND round=p_round AND category=p_category AND card_id=p_card_id) THEN RAISE EXCEPTION 'Esta cartela já recebeu esta categoria nesta rodada.'; END IF;
 v_limit:=CASE WHEN (v_cfg->>'multiple')::boolean THEN (v_cfg->>'limit')::integer ELSE 1 END;
 IF (SELECT count(*) FROM public.inappi_awards WHERE draw_id=p_draw_id AND round=p_round AND category=p_category)>=v_limit THEN RAISE EXCEPTION 'Limite de ganhadores desta categoria atingido.'; END IF;
 INSERT INTO public.inappi_awards(participant_id,card_id,draw_id,round,category,prize_title,participant_name,card_numbers,drawn_numbers) SELECT v_card.participant_id,v_card.id,p_draw_id,p_round,p_category,v_cfg->>'title',full_name,v_card.numbers,v_state.numbers FROM public.inappi_participants WHERE id=v_card.participant_id RETURNING id INTO v_id;
 PERFORM realtime.send('{}'::jsonb,'game_changed','inappi-draw-'||p_draw_id::text,false);
 RETURN v_id;
END; $$;
REVOKE ALL ON FUNCTION public.inappi_confirm_award(uuid,uuid,text,integer) FROM PUBLIC,anon,authenticated; GRANT EXECUTE ON FUNCTION public.inappi_confirm_award(uuid,uuid,text,integer) TO service_role;