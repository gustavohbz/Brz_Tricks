CREATE OR REPLACE FUNCTION public.valid_planner_changes_100(value jsonb, previous jsonb) RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path = pg_catalog, public AS $$
DECLARE day_key text; activities jsonb; item jsonb; prior_count integer; existing text[];
BEGIN
 IF jsonb_typeof(value) IS DISTINCT FROM 'object' THEN RETURN false; END IF;
 IF jsonb_typeof(previous) IS DISTINCT FROM 'object' THEN previous := '{}'::jsonb; END IF;
 SELECT array_agg(entry #>> '{}') INTO existing FROM jsonb_each(previous) e CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(e.value)='array' THEN e.value ELSE '[]'::jsonb END) entry WHERE jsonb_typeof(entry)='string';
 FOR day_key, activities IN SELECT * FROM jsonb_each(value) LOOP
  IF day_key='stretchingDefaultApplied' THEN IF jsonb_typeof(activities) IS DISTINCT FROM 'boolean' THEN RETURN false; END IF; CONTINUE; END IF;
  IF day_key NOT IN ('seg','ter','qua','qui','sex','sab','dom') OR jsonb_typeof(activities) IS DISTINCT FROM 'array' THEN RETURN false; END IF;
  prior_count := CASE WHEN jsonb_typeof(previous->day_key)='array' THEN jsonb_array_length(previous->day_key) ELSE 0 END;
  IF jsonb_array_length(activities) > greatest(30,prior_count) THEN RETURN false; END IF;
  FOR item IN SELECT * FROM jsonb_array_elements(activities) LOOP
   IF jsonb_typeof(item) IS DISTINCT FROM 'string' THEN RETURN false; END IF;
   IF COALESCE((item #>> '{}') = ANY(existing), false) THEN CONTINUE; END IF;
   IF NOT public.valid_planner_text_100(jsonb_build_object(day_key,jsonb_build_array(item))) THEN RETURN false; END IF;
  END LOOP;
 END LOOP;
 RETURN true;
EXCEPTION WHEN OTHERS THEN RETURN false;
END $$;
GRANT EXECUTE ON FUNCTION public.valid_planner_changes_100(jsonb,jsonb) TO anon, authenticated, service_role;
CREATE OR REPLACE FUNCTION public.enforce_user_text_100() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE row_value jsonb := to_jsonb(NEW); previous jsonb; field text; fields text[];
BEGIN
 IF TG_OP = 'UPDATE' THEN previous := to_jsonb(OLD); END IF;
 fields := CASE TG_TABLE_NAME WHEN 'products' THEN ARRAY['name','description','pickup_location'] WHEN 'skaters' THEN ARRAY['name','bio','home_park'] WHEN 'pista_comentarios' THEN ARRAY['texto'] WHEN 'profiles' THEN ARRAY['truck','shape','wheel','bearing'] ELSE ARRAY[]::text[] END;
 FOREACH field IN ARRAY fields LOOP
  IF TG_OP='UPDATE' AND (row_value->field) IS NOT DISTINCT FROM (previous->field) THEN CONTINUE; END IF;
  IF (row_value->>field) IS NOT NULL AND NOT public.valid_free_text_100(row_value->>field) THEN RAISE EXCEPTION 'Use up to 100 letters, numbers, spaces or hyphens' USING ERRCODE='23514'; END IF;
 END LOOP;
 IF TG_TABLE_NAME='profiles' AND (TG_OP='INSERT' OR (row_value->'plan') IS DISTINCT FROM (previous->'plan')) AND NOT public.valid_planner_changes_100(row_value->'plan', previous->'plan') THEN RAISE EXCEPTION 'Invalid planner activity text' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;