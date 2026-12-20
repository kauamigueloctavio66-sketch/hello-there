-- Stage the number privately for the presenter; publish it only after explicit confirmation.
ALTER TABLE public.game_state
  ADD COLUMN IF NOT EXISTS pending_number integer
  CHECK (pending_number IS NULL OR pending_number BETWEEN 1 AND 75);

CREATE OR REPLACE FUNCTION public.inappi_draw_number(p_draw_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_state public.game_state%ROWTYPE;
  v_number integer;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role'
     AND (auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin')) THEN
    RAISE EXCEPTION 'Somente administradores podem sortear números.' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.inappi_draws WHERE id = p_draw_id AND status = 'active') THEN
    RAISE EXCEPTION 'Ative o sorteio antes de sortear números.' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_state
  FROM public.game_state
  WHERE draw_id = p_draw_id
  FOR UPDATE;

  IF v_state.id IS NULL THEN
    RAISE EXCEPTION 'Estado do sorteio não encontrado.' USING ERRCODE = 'P0002';
  END IF;
  IF v_state.pending_number IS NOT NULL THEN
    RAISE EXCEPTION 'Envie ou desfaça o número que já está aguardando envio.' USING ERRCODE = '22023';
  END IF;

  SELECT candidate INTO v_number
  FROM generate_series(1, 75) AS candidate
  WHERE NOT (candidate = ANY(v_state.numbers))
  ORDER BY random()
  LIMIT 1;

  IF v_number IS NULL THEN
    RAISE EXCEPTION 'Todos os números já foram sorteados.' USING ERRCODE = '22023';
  END IF;

  UPDATE public.game_state
  SET pending_number = v_number, updated_at = now()
  WHERE id = v_state.id;

  PERFORM realtime.send('{}'::jsonb, 'game_changed', 'inappi-draw-' || p_draw_id::text, false);
  RETURN v_number;
END;
$$;

CREATE OR REPLACE FUNCTION public.inappi_publish_number(p_draw_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_state public.game_state%ROWTYPE;
  v_number integer;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role'
     AND (auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin')) THEN
    RAISE EXCEPTION 'Somente administradores podem enviar números.' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.inappi_draws WHERE id = p_draw_id AND status = 'active') THEN
    RAISE EXCEPTION 'Ative o sorteio antes de enviar o número.' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_state
  FROM public.game_state
  WHERE draw_id = p_draw_id
  FOR UPDATE;

  IF v_state.id IS NULL OR v_state.pending_number IS NULL THEN
    RAISE EXCEPTION 'Não existe número aguardando envio.' USING ERRCODE = '22023';
  END IF;

  v_number := v_state.pending_number;
  IF v_number = ANY(v_state.numbers) THEN
    RAISE EXCEPTION 'Este número já foi enviado nesta rodada.' USING ERRCODE = '23505';
  END IF;

  UPDATE public.game_state
  SET numbers = array_append(numbers, v_number),
      pending_number = NULL,
      updated_at = now()
  WHERE id = v_state.id;

  PERFORM realtime.send('{}'::jsonb, 'game_changed', 'inappi-draw-' || p_draw_id::text, false);
  RETURN v_number;
END;
$$;

CREATE OR REPLACE FUNCTION public.inappi_undo_number(p_draw_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_state public.game_state%ROWTYPE;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role'
     AND (auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin')) THEN
    RAISE EXCEPTION 'Somente administradores podem desfazer o sorteio.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_state
  FROM public.game_state
  WHERE draw_id = p_draw_id
  FOR UPDATE;

  IF v_state.id IS NULL THEN
    RAISE EXCEPTION 'Estado do sorteio não encontrado.' USING ERRCODE = 'P0002';
  END IF;

  IF v_state.pending_number IS NOT NULL THEN
    UPDATE public.game_state
    SET pending_number = NULL, updated_at = now()
    WHERE id = v_state.id;
    PERFORM realtime.send('{}'::jsonb, 'game_changed', 'inappi-draw-' || p_draw_id::text, false);
  ELSIF COALESCE(array_length(v_state.numbers, 1), 0) > 0 THEN
    UPDATE public.game_state
    SET numbers = CASE
      WHEN array_length(v_state.numbers, 1) <= 1 THEN '{}'::integer[]
      ELSE v_state.numbers[1:array_length(v_state.numbers, 1) - 1]
    END,
    updated_at = now()
    WHERE id = v_state.id;
    PERFORM realtime.send('{}'::jsonb, 'game_changed', 'inappi-draw-' || p_draw_id::text, false);
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.inappi_reset_draw(p_draw_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role'
     AND (auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin')) THEN
    RAISE EXCEPTION 'Somente administradores podem zerar o sorteio.' USING ERRCODE = '42501';
  END IF;

  PERFORM id FROM public.game_state WHERE draw_id = p_draw_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Estado do sorteio não encontrado.' USING ERRCODE = 'P0002';
  END IF;

  DELETE FROM public.cards WHERE draw_id = p_draw_id;
  UPDATE public.game_state
  SET numbers = '{}'::integer[], pending_number = NULL, round = round + 1, updated_at = now()
  WHERE draw_id = p_draw_id;
  PERFORM realtime.send('{}'::jsonb, 'game_changed', 'inappi-draw-' || p_draw_id::text, false);
END;
$$;

REVOKE ALL ON FUNCTION public.inappi_publish_number(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.inappi_publish_number(uuid) TO service_role;

-- A card may receive multiple category prizes only if those categories were
-- already complete at the exact same published draw state. After being
-- awarded, it is removed from the ongoing round.
CREATE OR REPLACE FUNCTION public.inappi_confirm_award(p_draw_id uuid,p_card_id uuid,p_category text,p_round integer)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_state public.game_state%ROWTYPE;
  v_card public.cards%ROWTYPE;
  v_cfg jsonb;
  v_limit integer;
  v_id uuid;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Acesso não autorizado.';
  END IF;

  SELECT * INTO v_state FROM public.game_state WHERE draw_id = p_draw_id FOR UPDATE;
  IF v_state.id IS NULL OR v_state.round <> p_round THEN
    RAISE EXCEPTION 'A rodada mudou. Atualize o painel.';
  END IF;

  SELECT category_prizes->p_category INTO v_cfg FROM public.inappi_draws WHERE id = p_draw_id;
  IF v_cfg IS NULL OR p_category NOT IN ('horizontal','vertical','full') THEN
    RAISE EXCEPTION 'Categoria inválida.';
  END IF;

  SELECT * INTO v_card FROM public.cards WHERE id = p_card_id AND draw_id = p_draw_id;
  IF v_card.id IS NULL OR v_card.participant_id IS NULL
     OR NOT public.inappi_card_wins(v_card.numbers,p_category,v_state.numbers) THEN
    RAISE EXCEPTION 'A cartela ainda não completou esta categoria.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.inappi_awards
    WHERE draw_id = p_draw_id AND round = p_round AND category = p_category AND card_id = p_card_id
  ) THEN
    RAISE EXCEPTION 'Esta cartela já recebeu esta categoria nesta rodada.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.inappi_awards
    WHERE draw_id = p_draw_id AND round = p_round AND card_id = p_card_id
      AND drawn_numbers IS DISTINCT FROM v_state.numbers
  ) THEN
    RAISE EXCEPTION 'Esta cartela já foi contemplada e não participa dos números seguintes.';
  END IF;

  v_limit := CASE WHEN (v_cfg->>'multiple')::boolean THEN (v_cfg->>'limit')::integer ELSE 1 END;
  IF (SELECT count(*) FROM public.inappi_awards
      WHERE draw_id = p_draw_id AND round = p_round AND category = p_category) >= v_limit THEN
    RAISE EXCEPTION 'Limite de ganhadores desta categoria atingido.';
  END IF;

  INSERT INTO public.inappi_awards(
    participant_id,card_id,draw_id,round,category,prize_title,
    participant_name,card_numbers,drawn_numbers
  )
  SELECT v_card.participant_id,v_card.id,p_draw_id,p_round,p_category,
         v_cfg->>'title',p.full_name,v_card.numbers,v_state.numbers
  FROM public.inappi_participants p
  WHERE p.id = v_card.participant_id
  RETURNING id INTO v_id;

  PERFORM realtime.send('{}'::jsonb,'game_changed','inappi-draw-'||p_draw_id::text,false);
  RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.inappi_confirm_award(uuid,uuid,text,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.inappi_confirm_award(uuid,uuid,text,integer) TO service_role;
