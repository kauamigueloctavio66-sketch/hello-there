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
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN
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
REVOKE ALL ON FUNCTION public.inappi_save_draw(uuid, text, text, text, text, boolean, integer) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.inappi_save_draw(uuid, text, text, text, text, boolean, integer) TO authenticated, service_role;
