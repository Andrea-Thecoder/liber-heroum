-- Parole chiave delle pagine: i testi con il segno "keyword" nel contenuto, uno per riga (null se non ce ne sono).
-- Pezzi segnati e vicini nello stesso paragrafo (per esempio con una parola in grassetto) sono una sola parola chiave.
-- Niente join o group by: PostgreSQL la stimerebbe pesante e la compilerebbe (JIT) a ogni salvataggio, 100 volte piu' lenta.
create function diary_page_keywords(content jsonb) returns text
  language sql immutable strict parallel safe
as $$
  select nullif(btrim(regexp_replace(string_agg((
      select string_agg(case when jsonb_path_exists(inline, '$.marks[*] ? (@.type == "keyword")')
                             then coalesce(inline ->> 'text', E'\n') else E'\n' end, '' order by inline_order)
      from jsonb_path_query(paragraph, '$.content[*]') with ordinality as i(inline, inline_order)
    ), E'\n' order by paragraph_order), '\n+', E'\n', 'g'), E'\n'), '')
  from jsonb_path_query(content, 'strict $.** ? (@.type == "paragraph")') with ordinality as p(paragraph, paragraph_order)
$$;

-- keywords: la calcola il database a ogni salvataggio. Senza indice: la ricerca parte sempre dalle pagine di un utente.
alter table diary_page add column keywords text generated always as (diary_page_keywords(content)) stored;

-- content_updated_at: ultima modifica del testo; updated_at cambia anche quando la pagina viene solo rinumerata.
alter table diary_page add column content_updated_at timestamptz;
update diary_page set content_updated_at = updated_at;
alter table diary_page alter column content_updated_at set default now();
alter table diary_page alter column content_updated_at set not null;
