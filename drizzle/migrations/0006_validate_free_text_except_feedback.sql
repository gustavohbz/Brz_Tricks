CREATE OR REPLACE FUNCTION public.valid_free_text_100(value text) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = pg_catalog AS $$ SELECT value IS NOT NULL AND char_length(value) <= 100 AND value = normalize(value, NFC) AND value ~ '^[[:alnum:] -]*$' $$;
GRANT EXECUTE ON FUNCTION public.valid_free_text_100(text) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.valid_planner_text_100(value jsonb) RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path = pg_catalog, public AS $$
DECLARE day_key text; activities jsonb; item jsonb; raw text; entry jsonb; kind text; category text;
BEGIN
 IF jsonb_typeof(value) IS DISTINCT FROM 'object' THEN RETURN false; END IF;
 FOR day_key, activities IN SELECT * FROM jsonb_each(value) LOOP
  IF day_key = 'stretchingDefaultApplied' THEN
   IF jsonb_typeof(activities) IS DISTINCT FROM 'boolean' THEN RETURN false; END IF;
   CONTINUE;
  END IF;
  IF day_key NOT IN ('seg','ter','qua','qui','sex','sab','dom') OR jsonb_typeof(activities) IS DISTINCT FROM 'array' THEN RETURN false; END IF;
  IF jsonb_array_length(activities) > 30 THEN RETURN false; END IF;
  FOR item IN SELECT * FROM jsonb_array_elements(activities) LOOP
   IF jsonb_typeof(item) IS DISTINCT FROM 'string' THEN RETURN false; END IF;
   raw := item #>> '{}';
   IF left(raw, 15) = 'brz-planner-v1:' THEN RETURN false; END IF;
   IF left(raw, 14) = 'brz-planner-v1:' THEN
    entry := substring(raw FROM 15)::jsonb;
    IF jsonb_typeof(entry) IS DISTINCT FROM 'object' THEN RETURN false; END IF;
    IF (SELECT count(*) FROM jsonb_object_keys(entry)) <> 3 OR NOT (entry ?& ARRAY['type','category','name']) THEN RETURN false; END IF;
    IF jsonb_typeof(entry->'name') IS DISTINCT FROM 'string' OR NOT public.valid_free_text_100(entry->>'name') OR char_length(btrim(entry->>'name')) < 1 THEN RETURN false; END IF;
    kind := entry->>'type'; category := entry->>'category';
    IF NOT COALESCE((kind='SLIDES' AND category IN ('bordas','corrimaos')) OR (kind='GRINDS' AND category='manobras') OR (kind='TRICKS' AND category IN ('flat','subindo','descendo')) OR (kind='FORTALECIMENTO' AND category IN ('condicionamento','alongamento')), false) THEN RETURN false; END IF;
   ELSE
    IF NOT public.valid_free_text_100(raw) OR char_length(btrim(raw)) < 1 THEN RETURN false; END IF;
   END IF;
  END LOOP;
 END LOOP;
 RETURN true;
EXCEPTION WHEN OTHERS THEN RETURN false;
END $$;
GRANT EXECUTE ON FUNCTION public.valid_planner_text_100(jsonb) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.enforce_user_text_100() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE row_value jsonb := to_jsonb(NEW); previous jsonb; field text; fields text[];
BEGIN
 IF TG_OP = 'UPDATE' THEN previous := to_jsonb(OLD); END IF;
 fields := CASE TG_TABLE_NAME WHEN 'products' THEN ARRAY['name','description','pickup_location'] WHEN 'skaters' THEN ARRAY['name','bio','home_park'] WHEN 'pista_comentarios' THEN ARRAY['texto'] WHEN 'profiles' THEN ARRAY['truck','shape','wheel','bearing'] ELSE ARRAY[]::text[] END;
 FOREACH field IN ARRAY fields LOOP
  IF TG_OP='UPDATE' AND (row_value->field) IS NOT DISTINCT FROM (previous->field) THEN CONTINUE; END IF;
  IF (row_value->>field) IS NOT NULL AND NOT public.valid_free_text_100(row_value->>field) THEN RAISE EXCEPTION 'Use up to 100 letters, numbers, spaces or hyphens' USING ERRCODE='23514'; END IF;
 END LOOP;
 IF TG_TABLE_NAME='profiles' AND (TG_OP='INSERT' OR (row_value->'plan') IS DISTINCT FROM (previous->'plan')) AND NOT public.valid_planner_text_100(row_value->'plan') THEN RAISE EXCEPTION 'Invalid planner activity text' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.enforce_user_text_100() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER enforce_user_text_100 BEFORE INSERT OR UPDATE ON public.products FOR EACH ROW EXECUTE FUNCTION public.enforce_user_text_100();
CREATE TRIGGER enforce_user_text_100 BEFORE INSERT OR UPDATE ON public.skaters FOR EACH ROW EXECUTE FUNCTION public.enforce_user_text_100();
CREATE TRIGGER enforce_user_text_100 BEFORE INSERT OR UPDATE ON public.pista_comentarios FOR EACH ROW EXECUTE FUNCTION public.enforce_user_text_100();
CREATE TRIGGER enforce_user_text_100 BEFORE INSERT OR UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.enforce_user_text_100();
ALTER TABLE public.skaters DROP CONSTRAINT skaters_name_check;
ALTER TABLE public.skaters ADD CONSTRAINT skaters_name_check CHECK (char_length(btrim(name)) BETWEEN 2 AND 100 AND name !~ '[<>]') NOT VALID;