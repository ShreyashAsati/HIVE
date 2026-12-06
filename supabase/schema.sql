-- Run this once in Supabase: SQL Editor > New query > paste > Run
create extension if not exists vector;

create table if not exists documents (
  id uuid primary key default gen_random_uuid(),
  title text,
  summary text,
  category text,
  tags text[] default '{}',
  entities jsonb default '[]',
  source_type text,          -- 'note' | 'pdf' | 'text' | 'link'
  raw_text text,
  created_at timestamptz default now()
);

create table if not exists chunks (
  id uuid primary key default gen_random_uuid(),
  doc_id uuid references documents(id) on delete cascade,
  chunk_index int,
  content text,
  embedding vector(768)
);

create index if not exists chunks_embedding_idx
  on chunks using hnsw (embedding vector_cosine_ops);

-- Semantic search: returns the closest chunks to a query embedding
create or replace function match_chunks(
  query_embedding vector(768),
  match_count int default 8
)
returns table (id uuid, doc_id uuid, content text, similarity float)
language sql stable as $$
  select c.id, c.doc_id, c.content,
         1 - (c.embedding <=> query_embedding) as similarity
  from chunks c
  order by c.embedding <=> query_embedding
  limit match_count;
$$;
