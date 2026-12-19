CREATE OR REPLACE FUNCTION public.inappi_save_draw(
  p_draw_id uuid DEFAULT NULL,
  p_title text DEFAULT '',
  p_prize_title text DEFAULT '',
  p_winning_rule text DEFAULT 'horizontal',
  p_status text DEFAULT 'inactive',
  p_allow_multiple_winners boolean DEFAULT false,
  p_winner_limit integer DEFAULT 1
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id uuid;
  v_title text := btrim(p_title);
  v_prize text := btrim(p_prize_title);
  v_limit integer := CASE WHEN p_allow_multiple_winners THEN p_winner_limit ELSE 1 END;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' AND (auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin')) THEN
    RAISE EXCEPTION 'Somente administradores podem gerenciar sorteios.' USING ERRCODE = '42501';
  END IF;
  IF char_length(v_title) NOT BETWEEN 2 AND 120 OR char_length(v_prize) NOT BETWEEN 2 AND 160 THEN
    RAISE EXCEPTION 'Informe o nome do sorteio e o prêmio.' USING ERRCODE = '22023';
  END IF;
  IF p_winning_rule NOT IN ('horizontal', 'vertical', 'full') OR p_status NOT IN ('active', 'inactive') THEN
    RAISE EXCEPTION 'Regra ou situação do sorteio inválida.' USING ERRCODE = '22023';
  END IF;
  IF v_limit IS NULL OR v_limit NOT BETWEEN 1 AND 100 OR (p_allow_multiple_winners AND v_limit < 2) THEN
    RAISE EXCEPTION 'Informe uma quantidade válida de ganhadores.' USING ERRCODE = '22023';
  END IF;

  IF p_draw_id IS NULL THEN
    INSERT INTO public.inappi_draws (
      title, prize_title, winning_rule, status, allow_multiple_winners, winner_limit
    ) VALUES (
      v_title, v_prize, p_winning_rule, p_status, p_allow_multiple_winners, v_limit
    ) RETURNING id INTO v_id;
    INSERT INTO public.game_state (draw_id) VALUES (v_id);
  ELSE
    UPDATE public.inappi_draws SET
      title = v_title,
      prize_title = v_prize,
      winning_rule = p_winning_rule,
      status = p_status,
      allow_multiple_winners = p_allow_multiple_winners,
      winner_limit = v_limit
    WHERE id = p_draw_id
    RETURNING id INTO v_id;
    IF v_id IS NULL THEN RAISE EXCEPTION 'Sorteio não encontrado.' USING ERRCODE = 'P0002'; END IF;
  END IF;
  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.inappi_draw_number(p_draw_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_state_id integer;
  v_numbers integer[];
  v_number integer;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' AND (auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin')) THEN
    RAISE EXCEPTION 'Somente administradores podem sortear números.' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.inappi_draws WHERE id = p_draw_id AND status = 'active') THEN
    RAISE EXCEPTION 'Ative o sorteio antes de sortear números.' USING ERRCODE = '22023';
  END IF;
  SELECT id, numbers INTO v_state_id, v_numbers FROM public.game_state WHERE draw_id = p_draw_id FOR UPDATE;
  IF v_state_id IS NULL THEN RAISE EXCEPTION 'Estado do sorteio não encontrado.' USING ERRCODE = 'P0002'; END IF;

  SELECT candidate INTO v_number
  FROM generate_series(1, 75) AS candidate
  WHERE NOT (candidate = ANY(v_numbers))
  ORDER BY random()
  LIMIT 1;
  IF v_number IS NULL THEN RAISE EXCEPTION 'Todos os números já foram sorteados.' USING ERRCODE = '22023'; END IF;

  UPDATE public.game_state SET numbers = array_append(numbers, v_number), updated_at = now()
  WHERE id = v_state_id;
  RETURN v_number;
END;
$$;

CREATE OR REPLACE FUNCTION public.inappi_undo_number(p_draw_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' AND (auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin')) THEN
    RAISE EXCEPTION 'Somente administradores podem desfazer o sorteio.' USING ERRCODE = '42501';
  END IF;
  PERFORM id FROM public.game_state WHERE draw_id = p_draw_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Estado do sorteio não encontrado.' USING ERRCODE = 'P0002'; END IF;
  UPDATE public.game_state SET
    numbers = CASE
      WHEN COALESCE(array_length(numbers, 1), 0) <= 1 THEN '{}'::integer[]
      ELSE numbers[1:array_length(numbers, 1) - 1]
    END,
    updated_at = now()
  WHERE draw_id = p_draw_id AND COALESCE(array_length(numbers, 1), 0) > 0;
END;
$$;

CREATE OR REPLACE FUNCTION public.inappi_reset_draw(p_draw_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' AND (auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin')) THEN
    RAISE EXCEPTION 'Somente administradores podem zerar o sorteio.' USING ERRCODE = '42501';
  END IF;
  PERFORM id FROM public.game_state WHERE draw_id = p_draw_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Estado do sorteio não encontrado.' USING ERRCODE = 'P0002'; END IF;
  DELETE FROM public.cards WHERE draw_id = p_draw_id;
  UPDATE public.game_state SET numbers = '{}'::integer[], round = round + 1, updated_at = now()
  WHERE draw_id = p_draw_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.inappi_save_draw(uuid, text, text, text, text, boolean, integer) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.inappi_draw_number(uuid) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.inappi_undo_number(uuid) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.inappi_reset_draw(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.inappi_save_draw(uuid, text, text, text, text, boolean, integer) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.inappi_draw_number(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.inappi_undo_number(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.inappi_reset_draw(uuid) TO authenticated, service_role;