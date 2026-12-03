CREATE TABLE public.game_state (
  id int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  numbers int[] NOT NULL DEFAULT '{}',
  round int NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.game_state TO anon, authenticated;
GRANT ALL ON public.game_state TO service_role;
ALTER TABLE public.game_state ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone reads game" ON public.game_state FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Anyone updates game" ON public.game_state FOR UPDATE TO anon, authenticated USING (id = 1) WITH CHECK (id = 1);
INSERT INTO public.game_state (id) VALUES (1);

CREATE TABLE public.cards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
  numbers int[] NOT NULL CHECK (array_length(numbers, 1) = 25),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.cards TO anon, authenticated;
GRANT ALL ON public.cards TO service_role;
ALTER TABLE public.cards ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone reads cards" ON public.cards FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Anyone creates cards" ON public.cards FOR INSERT TO anon, authenticated WITH CHECK (true);

ALTER PUBLICATION supabase_realtime ADD TABLE public.game_state;
ALTER PUBLICATION supabase_realtime ADD TABLE public.cards;