-- Day 3: run once in Supabase SQL Editor.
-- Finds notes similar to a given note by averaging each note's chunk vectors.
create or replace function related_documents(target uuid, match_count int default 5)
returns table (id uuid, title text, category text, similarity float)
language sql stable as $$
  with t as (select avg(embedding) as e from chunks where doc_id = target)
  select d.id, d.title, d.category,
         1 - (avg(c.embedding) <=> (select e from t)) as similarity
  from chunks c
  join documents d on d.id = c.doc_id
  where c.doc_id <> target
  group by d.id, d.title, d.category
  order by similarity desc
  limit match_count;
$$;
