CREATE FUNCTION public.inappi_broadcast_draw_list() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ BEGIN PERFORM realtime.send('{}'::jsonb,'list_changed','inappi-draw-list',false); RETURN NEW; END; $$;
CREATE TRIGGER inappi_draw_list_changed AFTER INSERT OR UPDATE ON public.inappi_draws FOR EACH STATEMENT EXECUTE FUNCTION public.inappi_broadcast_draw_list();
REVOKE ALL ON FUNCTION public.inappi_broadcast_draw_list() FROM PUBLIC,anon,authenticated;
CREATE INDEX inappi_participant_phone_digits_idx ON public.inappi_participants ((regexp_replace(phone,'[^0-9]','','g')));
CREATE FUNCTION public.inappi_search_participants(p_term text,p_digits text,p_cpf_hash text) RETURNS SETOF public.inappi_participants LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'Acesso não autorizado.'; END IF;
 RETURN QUERY SELECT p.* FROM public.inappi_participants p WHERE p_term='' OR p.full_name ILIKE '%'||replace(replace(replace(p_term,'\\','\\\\'),'%','\%'),'_','\_')||'%' OR (p_digits<>'' AND regexp_replace(p.phone,'[^0-9]','','g') LIKE '%'||p_digits||'%') OR p.id IN (SELECT c.participant_id FROM public.inappi_participant_credentials c WHERE c.cpf_hash=p_cpf_hash);
 END; $$;
REVOKE ALL ON FUNCTION public.inappi_search_participants(text,text,text) FROM PUBLIC,anon,authenticated; GRANT EXECUTE ON FUNCTION public.inappi_search_participants(text,text,text) TO service_role;