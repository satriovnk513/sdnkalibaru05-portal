-- Penanggung jawab (pembina) tiap ekstrakurikuler — tampil di website & dikelola di Panel Admin.
alter table public.extracurricular
    add column if not exists pembina text check (pembina is null or length(pembina) <= 120);
comment on column public.extracurricular.pembina is 'Nama guru penanggung jawab ekskul (tahun ajaran berjalan).';
