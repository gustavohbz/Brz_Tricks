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
   IF left(raw, length('brz-planner-v1:')) = 'brz-planner-v1:' THEN
    entry := substring(raw FROM length('brz-planner-v1:') + 1)::jsonb;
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