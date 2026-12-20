ALTER TABLE public.inappi_awards ADD COLUMN public_hidden_at timestamptz;
CREATE INDEX inappi_awards_visible_created_idx ON public.inappi_awards(created_at DESC, id) WHERE public_hidden_at IS NULL;
CREATE INDEX IF NOT EXISTS inappi_awards_participant_round_idx ON public.inappi_awards(participant_id, draw_id, round);
-- Award participant identifiers are immutable historical snapshots, like card_id.
-- Removing this live FK permits deleting a registration without deleting its awards.
ALTER TABLE public.inappi_awards DROP CONSTRAINT inappi_awards_participant_id_fkey;
COMMENT ON COLUMN public.inappi_awards.participant_id IS 'Historical participant UUID snapshot; intentionally retained after registration deletion, like card_id.';

CREATE OR REPLACE FUNCTION public.inappi_awards_changed() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
 PERFORM realtime.send('{}'::jsonb,'awards_changed','inappi-public-awards',false);
 RETURN NULL;
END; $$;
REVOKE ALL ON FUNCTION public.inappi_awards_changed() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER inappi_awards_public_changed AFTER INSERT OR UPDATE ON public.inappi_awards FOR EACH STATEMENT EXECUTE FUNCTION public.inappi_awards_changed();

CREATE OR REPLACE FUNCTION public.inappi_guard_card_play() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_round integer;
BEGIN
 IF NEW.participant_id IS NOT NULL AND NEW.draw_id IS NOT NULL THEN
  SELECT round INTO v_round FROM public.game_state WHERE draw_id=NEW.draw_id FOR UPDATE;
  PERFORM id FROM public.inappi_participants WHERE id=NEW.participant_id FOR KEY SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Cadastro não encontrado.'; END IF;
  IF EXISTS(SELECT 1 FROM public.inappi_awards WHERE participant_id=NEW.participant_id AND draw_id=NEW.draw_id AND round=v_round) THEN
   RAISE EXCEPTION 'Você já foi contemplado. Sua participação nesta rodada foi encerrada.';
  END IF;
 END IF;
 RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.inappi_guard_card_play() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER inappi_card_play_guard BEFORE INSERT OR UPDATE ON public.cards FOR EACH ROW EXECUTE FUNCTION public.inappi_guard_card_play();

CREATE OR REPLACE FUNCTION public.inappi_join_registered_draw(p_participant_id uuid,p_draw_id uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_person public.inappi_participants%ROWTYPE; v_id uuid; v_round integer; v_grid integer[] := array_fill(0,ARRAY[25]); v_pool integer[]; v_col integer; v_row integer;
BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'Acesso não autorizado.'; END IF;
 SELECT round INTO v_round FROM public.game_state WHERE draw_id=p_draw_id FOR UPDATE;
 IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM public.inappi_draws WHERE id=p_draw_id AND status='active') THEN RAISE EXCEPTION 'Escolha um sorteio ativo.'; END IF;
 SELECT * INTO v_person FROM public.inappi_participants WHERE id=p_participant_id FOR KEY SHARE;
 IF v_person.id IS NULL THEN RAISE EXCEPTION 'Cadastro não encontrado.'; END IF;
 IF EXISTS(SELECT 1 FROM public.inappi_awards WHERE participant_id=p_participant_id AND draw_id=p_draw_id AND round=v_round) THEN RAISE EXCEPTION 'Você já foi contemplado. Sua participação nesta rodada foi encerrada.'; END IF;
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
REVOKE ALL ON FUNCTION public.inappi_join_registered_draw(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.inappi_join_registered_draw(uuid,uuid) TO service_role;

-- Extend both existing authenticated join and award logic without changing generation/prize rules.
DO $$ DECLARE v_def text; BEGIN
 v_def := pg_get_functiondef('public.inappi_join_draw(uuid)'::regprocedure);
 IF position('PERFORM pg_advisory_xact_lock' in v_def)=0 THEN RAISE EXCEPTION 'Unexpected join definition'; END IF;
 v_def := replace(v_def,'  PERFORM pg_advisory_xact_lock', E'  PERFORM id FROM public.game_state WHERE draw_id=p_draw_id FOR UPDATE;\n  IF EXISTS(SELECT 1 FROM public.inappi_awards a JOIN public.game_state g ON g.draw_id=a.draw_id AND g.round=a.round WHERE a.participant_id=v_participant.id AND a.draw_id=p_draw_id) THEN RAISE EXCEPTION ''Você já foi contemplado. Sua participação nesta rodada foi encerrada.''; END IF;\n  PERFORM pg_advisory_xact_lock');
 EXECUTE v_def;
 v_def := pg_get_functiondef('public.inappi_confirm_award(uuid,uuid,text,integer)'::regprocedure);
 IF position('AND card_id = p_card_id' in v_def)=0 THEN RAISE EXCEPTION 'Unexpected award definition'; END IF;
 v_def := replace(v_def,'AND card_id = p_card_id'||chr(10)||'      AND drawn_numbers','AND participant_id = v_card.participant_id'||chr(10)||'      AND drawn_numbers');
 EXECUTE v_def;
END $$;

CREATE OR REPLACE FUNCTION public.inappi_clear_public_awards() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'Acesso não autorizado.'; END IF;
 UPDATE public.inappi_awards SET public_hidden_at=now() WHERE public_hidden_at IS NULL;
END; $$;
REVOKE ALL ON FUNCTION public.inappi_clear_public_awards() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.inappi_clear_public_awards() TO service_role;

CREATE OR REPLACE FUNCTION public.inappi_delete_participant(p_participant_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_draw uuid;
BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'Acesso não autorizado.'; END IF;
 PERFORM id FROM public.game_state WHERE draw_id IS NOT NULL ORDER BY id FOR UPDATE;
 PERFORM id FROM public.inappi_participants WHERE id=p_participant_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Cadastro não encontrado.'; END IF;
 FOR v_draw IN SELECT DISTINCT draw_id FROM public.inappi_participations WHERE participant_id=p_participant_id LOOP
  PERFORM realtime.send('{}'::jsonb,'game_changed','inappi-draw-'||v_draw::text,false);
 END LOOP;
 DELETE FROM public.cards WHERE participant_id=p_participant_id;
 DELETE FROM public.inappi_participations WHERE participant_id=p_participant_id;
 DELETE FROM public.inappi_participant_credentials WHERE participant_id=p_participant_id;
 DELETE FROM public.inappi_participants WHERE id=p_participant_id;
 PERFORM realtime.send('{}'::jsonb,'list_changed','inappi-draw-list',false);
END; $$;
REVOKE ALL ON FUNCTION public.inappi_delete_participant(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.inappi_delete_participant(uuid) TO service_role;