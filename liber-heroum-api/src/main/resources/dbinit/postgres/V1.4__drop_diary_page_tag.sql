-- I tag delle pagine non esistono piu': al loro posto ci sono le parole chiave (V1.3).
drop table diary_page_tag;

-- Serviva solo alla chiave esterna composta dei tag.
alter table diary_page drop constraint uq_diary_page_id_diary_id;
