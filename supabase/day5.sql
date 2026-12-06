-- Day 5: run once in Supabase SQL Editor.
-- Returns pairs of notes whose overall meaning is similar (cosine similarity).
create or replace function graph_edges(min_sim float default 0.5)
returns table (source uuid, target uuid, similarity float)
language sql stable as $$
  with d as (select doc_id, avg(embedding) as e from chunks group by doc_id)
  select a.doc_id, b.doc_id, 1 - (a.e <=> b.e)
  from d a
  join d b on a.doc_id < b.doc_id
  where 1 - (a.e <=> b.e) >= min_sim
  order by 3 desc
  limit 1500;
$$;
