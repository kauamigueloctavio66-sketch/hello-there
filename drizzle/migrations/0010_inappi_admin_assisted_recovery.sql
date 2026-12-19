CREATE FUNCTION public.inappi_redeem_access(p_cpf_hash text,p_access_hash text,p_replacement_hash text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_id uuid;
BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'Acesso não autorizado.'; END IF;
 UPDATE public.inappi_participant_credentials SET recovery_hash=p_replacement_hash WHERE cpf_hash=p_cpf_hash AND recovery_hash=p_access_hash RETURNING participant_id INTO v_id;
 IF v_id IS NULL THEN RAISE EXCEPTION 'CPF ou autorização incorreto, ou autorização já utilizada.'; END IF;
 RETURN v_id;
END; $$;
REVOKE ALL ON FUNCTION public.inappi_redeem_access(text,text,text) FROM PUBLIC,anon,authenticated; GRANT EXECUTE ON FUNCTION public.inappi_redeem_access(text,text,text) TO service_role;