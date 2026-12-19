CREATE TYPE public.app_role AS ENUM ('admin');

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE INDEX user_roles_user_id_idx ON public.user_roles (user_id);

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  );
$$;
REVOKE ALL ON FUNCTION public.has_role(uuid, public.app_role) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;
CREATE POLICY "Users read their own roles" ON public.user_roles
FOR SELECT TO authenticated USING (user_id = (select auth.uid()));

CREATE TABLE public.inappi_participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id uuid NOT NULL UNIQUE,
  full_name text NOT NULL CHECK (char_length(full_name) BETWEEN 3 AND 120),
  address text NOT NULL CHECK (char_length(address) BETWEEN 5 AND 250),
  phone text NOT NULL CHECK (char_length(phone) BETWEEN 8 AND 25),
  is_minor boolean NOT NULL DEFAULT false,
  privacy_consent_at timestamptz NOT NULL,
  privacy_policy_version text NOT NULL DEFAULT '2026-12-19',
  guardian_name text,
  guardian_phone text,
  guardian_consent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT inappi_minor_guardian_check CHECK (
    NOT is_minor OR (
      guardian_name IS NOT NULL AND char_length(guardian_name) BETWEEN 3 AND 120
      AND guardian_phone IS NOT NULL AND char_length(guardian_phone) BETWEEN 8 AND 25
      AND guardian_consent_at IS NOT NULL
    )
  )
);
GRANT SELECT ON public.inappi_participants TO authenticated;
GRANT ALL ON public.inappi_participants TO service_role;
ALTER TABLE public.inappi_participants ENABLE ROW LEVEL SECURITY;
CREATE INDEX inappi_participants_auth_user_id_idx ON public.inappi_participants (auth_user_id);
CREATE POLICY "Participant and admin read participant data" ON public.inappi_participants
FOR SELECT TO authenticated USING (
  auth_user_id = (select auth.uid())
  OR (select public.has_role((select auth.uid()), 'admin'))
);

CREATE TABLE public.inappi_draws (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (char_length(title) BETWEEN 2 AND 120),
  prize_title text NOT NULL CHECK (char_length(prize_title) BETWEEN 2 AND 160),
  winning_rule text NOT NULL CHECK (winning_rule IN ('horizontal', 'vertical', 'full')),
  status text NOT NULL DEFAULT 'inactive' CHECK (status IN ('active', 'inactive')),
  allow_multiple_winners boolean NOT NULL DEFAULT false,
  winner_limit integer NOT NULL DEFAULT 1 CHECK (winner_limit BETWEEN 1 AND 100),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.inappi_draws TO authenticated;
GRANT ALL ON public.inappi_draws TO service_role;
ALTER TABLE public.inappi_draws ENABLE ROW LEVEL SECURITY;
CREATE INDEX inappi_draws_status_created_at_idx ON public.inappi_draws (status, created_at DESC);
CREATE POLICY "Participants read active draws and admins read all" ON public.inappi_draws
FOR SELECT TO authenticated USING (
  status = 'active' OR (select public.has_role((select auth.uid()), 'admin'))
);

CREATE TABLE public.inappi_participations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  participant_id uuid NOT NULL REFERENCES public.inappi_participants(id) ON DELETE RESTRICT,
  draw_id uuid NOT NULL REFERENCES public.inappi_draws(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (participant_id, draw_id)
);
GRANT SELECT ON public.inappi_participations TO authenticated;
GRANT ALL ON public.inappi_participations TO service_role;
ALTER TABLE public.inappi_participations ENABLE ROW LEVEL SECURITY;
CREATE INDEX inappi_participations_participant_draw_idx ON public.inappi_participations (participant_id, draw_id);
CREATE INDEX inappi_participations_draw_participant_idx ON public.inappi_participations (draw_id, participant_id);
CREATE POLICY "Participant and admin read participations" ON public.inappi_participations
FOR SELECT TO authenticated USING (
  participant_id IN (
    SELECT id FROM public.inappi_participants WHERE auth_user_id = (select auth.uid())
  )
  OR (select public.has_role((select auth.uid()), 'admin'))
);

CREATE OR REPLACE FUNCTION public.inappi_set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.inappi_set_updated_at() FROM public, anon;
CREATE TRIGGER inappi_participants_set_updated_at
BEFORE UPDATE ON public.inappi_participants
FOR EACH ROW EXECUTE FUNCTION public.inappi_set_updated_at();
CREATE TRIGGER inappi_draws_set_updated_at
BEFORE UPDATE ON public.inappi_draws
FOR EACH ROW EXECUTE FUNCTION public.inappi_set_updated_at();

ALTER TABLE public.cards
  ADD COLUMN participant_id uuid REFERENCES public.inappi_participants(id) ON DELETE RESTRICT,
  ADD COLUMN draw_id uuid REFERENCES public.inappi_draws(id) ON DELETE RESTRICT;
CREATE INDEX cards_participant_id_idx ON public.cards (participant_id);
CREATE INDEX cards_draw_id_idx ON public.cards (draw_id);
CREATE UNIQUE INDEX cards_participant_draw_unique
ON public.cards (participant_id, draw_id)
WHERE participant_id IS NOT NULL AND draw_id IS NOT NULL;

ALTER TABLE public.game_state ADD COLUMN draw_id uuid REFERENCES public.inappi_draws(id) ON DELETE RESTRICT;
CREATE UNIQUE INDEX game_state_draw_id_unique ON public.game_state (draw_id) WHERE draw_id IS NOT NULL;
CREATE SEQUENCE public.game_state_id_seq;
SELECT setval('public.game_state_id_seq', GREATEST((SELECT COALESCE(max(id), 1) FROM public.game_state), 1));
ALTER SEQUENCE public.game_state_id_seq OWNED BY public.game_state.id;
ALTER TABLE public.game_state ALTER COLUMN id SET DEFAULT nextval('public.game_state_id_seq');
ALTER TABLE public.game_state DROP CONSTRAINT game_state_id_check;
GRANT ALL ON SEQUENCE public.game_state_id_seq TO service_role;

DROP POLICY "Anyone creates cards" ON public.cards;
DROP POLICY "Anyone reads cards" ON public.cards;
REVOKE INSERT ON public.cards FROM anon, authenticated;
REVOKE SELECT ON public.cards FROM anon;
CREATE POLICY "Participant and admin read cards" ON public.cards
FOR SELECT TO authenticated USING (
  participant_id IN (
    SELECT id FROM public.inappi_participants WHERE auth_user_id = (select auth.uid())
  )
  OR (select public.has_role((select auth.uid()), 'admin'))
);
DROP POLICY "Anyone updates game" ON public.game_state;
REVOKE UPDATE ON public.game_state FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.inappi_register_participant(
  p_full_name text,
  p_address text,
  p_phone text,
  p_is_minor boolean,
  p_guardian_name text DEFAULT NULL,
  p_guardian_phone text DEFAULT NULL,
  p_privacy_consent boolean DEFAULT false,
  p_guardian_consent boolean DEFAULT false
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id uuid;
  v_name text := btrim(p_full_name);
  v_address text := btrim(p_address);
  v_phone text := btrim(p_phone);
  v_guardian_name text := btrim(COALESCE(p_guardian_name, ''));
  v_guardian_phone text := btrim(COALESCE(p_guardian_phone, ''));
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'É necessário entrar com sua conta para se cadastrar.' USING ERRCODE = '42501';
  END IF;

  SELECT id INTO v_id FROM public.inappi_participants WHERE auth_user_id = auth.uid();
  IF v_id IS NOT NULL THEN RETURN v_id; END IF;

  IF char_length(v_name) NOT BETWEEN 3 AND 120 THEN
    RAISE EXCEPTION 'Informe o nome completo.' USING ERRCODE = '22023';
  END IF;
  IF char_length(v_address) NOT BETWEEN 5 AND 250 THEN
    RAISE EXCEPTION 'Informe o endereço completo.' USING ERRCODE = '22023';
  END IF;
  IF char_length(v_phone) NOT BETWEEN 8 AND 25 OR v_phone !~ '^[0-9()+ .-]+$' THEN
    RAISE EXCEPTION 'Informe um telefone válido.' USING ERRCODE = '22023';
  END IF;
  IF NOT p_privacy_consent THEN
    RAISE EXCEPTION 'É necessário aceitar o aviso de privacidade.' USING ERRCODE = '22023';
  END IF;
  IF p_is_minor AND (
    char_length(v_guardian_name) NOT BETWEEN 3 AND 120
    OR char_length(v_guardian_phone) NOT BETWEEN 8 AND 25
    OR v_guardian_phone !~ '^[0-9()+ .-]+$'
    OR NOT p_guardian_consent
  ) THEN
    RAISE EXCEPTION 'Informe os dados e a autorização do responsável.' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.inappi_participants (
    auth_user_id, full_name, address, phone, is_minor,
    privacy_consent_at, privacy_policy_version,
    guardian_name, guardian_phone, guardian_consent_at
  ) VALUES (
    auth.uid(), v_name, v_address, v_phone, p_is_minor,
    now(), '2026-12-19',
    CASE WHEN p_is_minor THEN v_guardian_name ELSE NULL END,
    CASE WHEN p_is_minor THEN v_guardian_phone ELSE NULL END,
    CASE WHEN p_is_minor THEN now() ELSE NULL END
  )
  ON CONFLICT (auth_user_id) DO NOTHING
  RETURNING id INTO v_id;

  IF v_id IS NULL THEN
    SELECT id INTO v_id FROM public.inappi_participants WHERE auth_user_id = auth.uid();
  END IF;
  RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.inappi_register_participant(text, text, text, boolean, text, text, boolean, boolean) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.inappi_register_participant(text, text, text, boolean, text, text, boolean, boolean) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.inappi_save_draw(
  p_draw_id uuid,
  p_title text,
  p_prize_title text,
  p_winning_rule text,
  p_status text,
  p_allow_multiple_winners boolean,
  p_winner_limit integer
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

CREATE OR REPLACE FUNCTION public.inappi_join_draw(p_draw_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_participant public.inappi_participants%ROWTYPE;
  v_card_id uuid;
  v_grid integer[] := array_fill(0, ARRAY[25]);
  v_pool integer[];
  v_chosen integer[];
  v_column integer;
  v_row integer;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Entre com sua conta para participar.' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.inappi_draws WHERE id = p_draw_id AND status = 'active') THEN
    RAISE EXCEPTION 'Escolha um sorteio ativo.' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO v_participant FROM public.inappi_participants WHERE auth_user_id = auth.uid();
  IF v_participant.id IS NULL THEN
    RAISE EXCEPTION 'Conclua seu cadastro antes de gerar a cartela.' USING ERRCODE = '22023';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(v_participant.id::text || ':' || p_draw_id::text, 0));
  SELECT id INTO v_card_id FROM public.cards
  WHERE participant_id = v_participant.id AND draw_id = p_draw_id;
  IF v_card_id IS NOT NULL THEN RETURN v_card_id; END IF;

  INSERT INTO public.inappi_participations (participant_id, draw_id)
  VALUES (v_participant.id, p_draw_id)
  ON CONFLICT (participant_id, draw_id) DO NOTHING;

  FOR v_column IN 0..4 LOOP
    SELECT array_agg(value ORDER BY random()) INTO v_pool
    FROM (SELECT generate_series(1 + v_column * 15, 15 + v_column * 15) AS value) numbers;
    SELECT array_agg(value ORDER BY value) INTO v_chosen
    FROM (SELECT unnest(v_pool[1:5]) AS value) selected_numbers;
    FOR v_row IN 0..4 LOOP
      v_grid[v_row * 5 + v_column + 1] := v_chosen[v_row + 1];
    END LOOP;
  END LOOP;
  v_grid[13] := 0;

  INSERT INTO public.cards (name, numbers, participant_id, draw_id)
  VALUES (left(v_participant.full_name, 60), v_grid, v_participant.id, p_draw_id)
  RETURNING id INTO v_card_id;
  RETURN v_card_id;
END;
$$;
REVOKE ALL ON FUNCTION public.inappi_join_draw(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.inappi_join_draw(uuid) TO authenticated, service_role;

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
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN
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
REVOKE ALL ON FUNCTION public.inappi_draw_number(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.inappi_draw_number(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.inappi_undo_number(p_draw_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN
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
REVOKE ALL ON FUNCTION public.inappi_undo_number(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.inappi_undo_number(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.inappi_reset_draw(p_draw_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Somente administradores podem zerar o sorteio.' USING ERRCODE = '42501';
  END IF;
  PERFORM id FROM public.game_state WHERE draw_id = p_draw_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Estado do sorteio não encontrado.' USING ERRCODE = 'P0002'; END IF;
  DELETE FROM public.cards WHERE draw_id = p_draw_id;
  UPDATE public.game_state SET numbers = '{}'::integer[], round = round + 1, updated_at = now()
  WHERE draw_id = p_draw_id;
END;
$$;
REVOKE ALL ON FUNCTION public.inappi_reset_draw(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.inappi_reset_draw(uuid) TO authenticated, service_role;

ALTER PUBLICATION supabase_realtime ADD TABLE public.inappi_draws;
