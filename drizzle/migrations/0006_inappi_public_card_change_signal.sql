CREATE OR REPLACE FUNCTION public.inappi_broadcast_card()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.draw_id IS NOT NULL THEN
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

DROP TRIGGER IF EXISTS inappi_card_broadcast ON public.cards;
CREATE TRIGGER inappi_card_broadcast
AFTER INSERT ON public.cards
FOR EACH ROW
EXECUTE FUNCTION public.inappi_broadcast_card();

REVOKE EXECUTE ON FUNCTION public.inappi_broadcast_card() FROM public, anon, authenticated;