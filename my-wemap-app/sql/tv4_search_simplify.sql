-- ============================================================
-- TV4 (Trần Tuấn Anh) — Tuần 3:
-- Tìm kiếm tiếng Việt không dấu (unaccent + pg_trgm),
-- trả kèm bbox/centroid (ST_PointOnSurface),
-- và đơn giản hóa ranh giới (ST_SimplifyPreserveTopology).
--
-- Chạy idempotent trên Supabase Dashboard -> SQL Editor -> Run
-- hoặc PostgreSQL 16 + PostGIS sau khi đã chạy sql/schema.sql.
-- ============================================================

CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS unaccent;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Hàm chuẩn hóa tiếng Việt bất biến (IMMUTABLE) để dùng được với GIN index
CREATE OR REPLACE FUNCTION public.immutable_vi_unaccent(input_text TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
STRICT
PARALLEL SAFE
SET search_path = public, extensions
AS $$
  SELECT lower(
    replace(
      replace(unaccent(trim(input_text)), 'đ', 'd'),
      'Đ', 'D'
    )
  );
$$;

-- Index phục vụ tìm kiếm không dấu / gần đúng (trigram) và lọc unit_type
CREATE INDEX IF NOT EXISTS idx_wards_name_unaccent_trgm
  ON public.wards
  USING GIN (public.immutable_vi_unaccent(name) gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_wards_city_unit_type
  ON public.wards (city_code, unit_type);

-- ============================================================
-- RPC 1: Tìm kiếm phường/xã không dấu + pg_trgm, lọc unit_type,
--        min_population, max_competitors, trả kèm bbox & centroid.
--        Bảo toàn ngữ nghĩa NULL (không tự quy NULL thành 0).
-- ============================================================
DROP FUNCTION IF EXISTS public.search_areas(TEXT, TEXT, TEXT, INTEGER, INTEGER, INTEGER, INTEGER);

CREATE OR REPLACE FUNCTION public.search_areas(
  p_city_code TEXT DEFAULT 'HN',
  p_search TEXT DEFAULT NULL,
  p_unit_type TEXT DEFAULT NULL,
  p_min_population INTEGER DEFAULT NULL,
  p_max_competitors INTEGER DEFAULT NULL,
  p_limit INTEGER DEFAULT 200,
  p_offset INTEGER DEFAULT 0
)
RETURNS TABLE (
  area_code TEXT,
  city_code TEXT,
  name TEXT,
  unit_type TEXT,
  area_km2 DOUBLE PRECISION,
  population_total INTEGER,
  age18_35_count INTEGER,
  population_year INTEGER,
  competitor_count INTEGER,
  amenity_count INTEGER,
  source_type TEXT,
  source_url TEXT,
  bbox JSONB,
  centroid JSONB,
  similarity_score DOUBLE PRECISION,
  total_count INTEGER
)
LANGUAGE sql
STABLE
PARALLEL SAFE
SET search_path = public, extensions
AS $$
  WITH params AS (
    SELECT
      upper(COALESCE(NULLIF(trim(p_city_code), ''), 'HN')) AS city_code,
      NULLIF(public.immutable_vi_unaccent(COALESCE(p_search, '')), '') AS q,
      regexp_replace(
        COALESCE(NULLIF(public.immutable_vi_unaccent(COALESCE(p_search, '')), ''), ''),
        '([%_\\])',
        '\\\1',
        'g'
      ) AS q_like,
      NULLIF(lower(trim(COALESCE(p_unit_type, ''))), '') AS unit_type,
      GREATEST(1, LEAST(COALESCE(p_limit, 200), 500)) AS lim,
      GREATEST(0, COALESCE(p_offset, 0)) AS off
  ),
  base AS (
    SELECT
      w.area_code,
      w.city_code,
      w.name,
      w.unit_type,
      w.area_km2,
      w.population_total,
      w.age18_35_count,
      w.population_year,
      w.competitor_count,
      w.amenity_count,
      w.source_type,
      w.source_url,
      public.immutable_vi_unaccent(w.name) AS norm_name,
      lower(w.area_code) AS norm_code,
      ST_MakeValid(ST_SetSRID(ST_GeomFromGeoJSON(w.geometry::text), 4326)) AS geom,
      p.q,
      p.q_like
    FROM public.wards w
    CROSS JOIN params p
    WHERE upper(w.city_code) = p.city_code
      AND (p.unit_type IS NULL OR lower(w.unit_type) = p.unit_type)
      AND (
        p_min_population IS NULL
        OR (w.population_total IS NOT NULL AND w.population_total >= p_min_population)
      )
      AND (
        p_max_competitors IS NULL
        OR (w.competitor_count IS NOT NULL AND w.competitor_count <= p_max_competitors)
      )
  ),
  scored AS (
    SELECT
      b.*,
      CASE
        WHEN b.q IS NULL THEN 1.0::DOUBLE PRECISION
        WHEN b.norm_name = b.q OR b.norm_code = b.q THEN 1.0::DOUBLE PRECISION
        WHEN b.norm_name LIKE b.q_like || '%' ESCAPE '\' THEN 0.95::DOUBLE PRECISION
        WHEN b.norm_name LIKE '%' || b.q_like || '%' ESCAPE '\'
          OR b.norm_code LIKE '%' || b.q_like || '%' ESCAPE '\' THEN 0.85::DOUBLE PRECISION
        ELSE GREATEST(
          similarity(b.norm_name, b.q),
          word_similarity(b.q, b.norm_name)
        )::DOUBLE PRECISION
      END AS sim_score,
      ST_PointOnSurface(b.geom) AS interior_pt
    FROM base b
    WHERE b.q IS NULL
      OR b.norm_name LIKE '%' || b.q_like || '%' ESCAPE '\'
      OR b.norm_code LIKE '%' || b.q_like || '%' ESCAPE '\'
      OR similarity(b.norm_name, b.q) >= 0.2
      OR word_similarity(b.q, b.norm_name) >= 0.35
  )
  SELECT
    s.area_code,
    s.city_code,
    s.name,
    s.unit_type,
    s.area_km2,
    s.population_total,
    s.age18_35_count,
    s.population_year,
    s.competitor_count,
    s.amenity_count,
    s.source_type,
    s.source_url,
    jsonb_build_array(
      round(ST_XMin(s.geom)::numeric, 6)::double precision,
      round(ST_YMin(s.geom)::numeric, 6)::double precision,
      round(ST_XMax(s.geom)::numeric, 6)::double precision,
      round(ST_YMax(s.geom)::numeric, 6)::double precision
    ) AS bbox,
    jsonb_build_object(
      'lon', round(ST_X(s.interior_pt)::numeric, 6)::double precision,
      'lat', round(ST_Y(s.interior_pt)::numeric, 6)::double precision
    ) AS centroid,
    round(s.sim_score::numeric, 4)::double precision AS similarity_score,
    COUNT(*) OVER()::integer AS total_count
  FROM scored s
  ORDER BY
    s.sim_score DESC,
    s.area_code ASC
  LIMIT (SELECT lim FROM params)
  OFFSET (SELECT off FROM params);
$$;

-- ============================================================
-- RPC 2: Trả về geometry đã đơn giản hóa bằng ST_SimplifyPreserveTopology
--        (mặc định tolerance = 0.0005 độ ~55m ở vĩ độ Hà Nội)
--        kèm bbox, centroid và số đỉnh trước/sau tối ưu.
-- ============================================================
DROP FUNCTION IF EXISTS public.get_areas_geojson_simplified(TEXT, TEXT, DOUBLE PRECISION);

CREATE OR REPLACE FUNCTION public.get_areas_geojson_simplified(
  p_city_code TEXT DEFAULT 'HN',
  p_unit_type TEXT DEFAULT NULL,
  p_tolerance DOUBLE PRECISION DEFAULT 0.0005
)
RETURNS TABLE (
  area_code TEXT,
  city_code TEXT,
  name TEXT,
  unit_type TEXT,
  area_km2 DOUBLE PRECISION,
  population_total INTEGER,
  age18_35_count INTEGER,
  population_year INTEGER,
  competitor_count INTEGER,
  amenity_count INTEGER,
  source_type TEXT,
  source_url TEXT,
  simplified_geometry JSONB,
  bbox JSONB,
  centroid JSONB,
  raw_vertices INTEGER,
  simplified_vertices INTEGER
)
LANGUAGE sql
STABLE
PARALLEL SAFE
SET search_path = public, extensions
AS $$
  WITH prepared AS (
    SELECT
      w.area_code,
      w.city_code,
      w.name,
      w.unit_type,
      w.area_km2,
      w.population_total,
      w.age18_35_count,
      w.population_year,
      w.competitor_count,
      w.amenity_count,
      w.source_type,
      w.source_url,
      ST_MakeValid(ST_SetSRID(ST_GeomFromGeoJSON(w.geometry::text), 4326)) AS raw_geom
    FROM public.wards w
    WHERE upper(w.city_code) = upper(COALESCE(NULLIF(trim(p_city_code), ''), 'HN'))
      AND (
        NULLIF(lower(trim(COALESCE(p_unit_type, ''))), '') IS NULL
        OR lower(w.unit_type) = lower(trim(p_unit_type))
      )
  ),
  simplified AS (
    SELECT
      p.*,
      ST_SimplifyPreserveTopology(p.raw_geom, GREATEST(COALESCE(p_tolerance, 0.0005), 0)) AS simp_geom,
      ST_PointOnSurface(p.raw_geom) AS interior_pt
    FROM prepared p
  )
  SELECT
    s.area_code,
    s.city_code,
    s.name,
    s.unit_type,
    s.area_km2,
    s.population_total,
    s.age18_35_count,
    s.population_year,
    s.competitor_count,
    s.amenity_count,
    s.source_type,
    s.source_url,
    ST_AsGeoJSON(s.simp_geom, 6)::jsonb AS simplified_geometry,
    jsonb_build_array(
      round(ST_XMin(s.raw_geom)::numeric, 6)::double precision,
      round(ST_YMin(s.raw_geom)::numeric, 6)::double precision,
      round(ST_XMax(s.raw_geom)::numeric, 6)::double precision,
      round(ST_YMax(s.raw_geom)::numeric, 6)::double precision
    ) AS bbox,
    jsonb_build_object(
      'lon', round(ST_X(s.interior_pt)::numeric, 6)::double precision,
      'lat', round(ST_Y(s.interior_pt)::numeric, 6)::double precision
    ) AS centroid,
    ST_NPoints(s.raw_geom)::integer AS raw_vertices,
    ST_NPoints(s.simp_geom)::integer AS simplified_vertices
  FROM simplified s
  ORDER BY s.area_code ASC;
$$;

-- Phân quyền gọi RPC cho anon / authenticated (chỉ đọc)
GRANT EXECUTE ON FUNCTION public.immutable_vi_unaccent(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.search_areas(TEXT, TEXT, TEXT, INTEGER, INTEGER, INTEGER, INTEGER) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_areas_geojson_simplified(TEXT, TEXT, DOUBLE PRECISION) TO anon, authenticated;
