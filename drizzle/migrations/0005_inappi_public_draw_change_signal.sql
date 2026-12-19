CREATE OR REPLACE FUNCTION public.inappi_broadcast_game_state()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.draw_id IS NOT NULL AND (OLD.numbers IS DISTINCT FROM NEW.numbers OR OLD.round IS DISTINCT FROM NEW.round) THEN
    PERFORM realtime.send(
      '{}'::jsonb,
      'game_changed',
      'inappi-draw-' || NEW.draw_id::text,
      false
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS inappi_game_state_broadcast ON public.game_state;
CREATE TRIGGER inappi_game_state_broadcast
AFTER UPDATE OF numbers, round ON public.game_state
FOR EACH ROW
EXECUTE FUNCTION public.inappi_broadcast_game_state();

REVOKE EXECUTE ON FUNCTION public.inappi_broadcast_game_state() FROM public, anon, authenticated;