-- =====================================================================
--  Sinerji Yüksek Teknoloji — Kalıp Yönetim Paneli (kaliptakip.site)
--  Supabase / PostgreSQL şeması
--
--  Kullanım: Supabase Dashboard → SQL Editor → bu dosyanın tamamını
--  yapıştırıp "Run" deyin. Script tekrar çalıştırılabilir (idempotent).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1) KALIPLAR: 26 Dikey Hamil (A–Z) + 20 Ağız Büzme (1–20)
-- ---------------------------------------------------------------------
create table if not exists public.kaliplar (
  kod        text primary key,
  ad         text not null unique,
  kategori   text not null check (kategori in ('dikey_hamil', 'agiz_buzme')),
  sira       integer not null,
  created_at timestamptz not null default now()
);

comment on table public.kaliplar is 'Atölyedeki sabit kalıp listesi (Dikey Hamiller A-Z, Ağız Büzme 1-20).';

insert into public.kaliplar (kod, ad, kategori, sira)
select chr(64 + i), chr(64 + i) || ' Hamili', 'dikey_hamil', i
from generate_series(1, 26) as i
on conflict (kod) do nothing;

insert into public.kaliplar (kod, ad, kategori, sira)
select 'AB-' || i, 'Ağız Büzme ' || i, 'agiz_buzme', 100 + i
from generate_series(1, 20) as i
on conflict (kod) do nothing;

-- ---------------------------------------------------------------------
-- 2) İŞLEMLER: Her çekirdek / ölçü işlemi bir satırdır
-- ---------------------------------------------------------------------
create table if not exists public.islemler (
  id          bigint generated always as identity primary key,
  kalip_kod   text not null references public.kaliplar (kod) on update cascade on delete restrict,
  cekirdek_no integer check (cekirdek_no is null or (cekirdek_no > 0 and cekirdek_no < 100000)),
  olcu_mm     numeric(10, 3) not null check (olcu_mm > 0 and olcu_mm < 100000),
  personel    text not null check (char_length(btrim(personel)) between 2 and 80),
  aciklama    text check (aciklama is null or char_length(aciklama) <= 500),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz
);

comment on table public.islemler is 'Kalıplara yapılan tarihli çekirdek/ölçü işlemleri.';

create index if not exists islemler_kalip_tarih_idx
  on public.islemler (kalip_kod, created_at desc, id desc);

-- ---------------------------------------------------------------------
-- 3) İŞ KURALI TETİKLEYİCİSİ
--    * Dikey hamillerde çekirdek no zorunludur.
--    * Ağız büzme kalıplarında çekirdek no tutulmaz (null'a çekilir).
--    * Güncellemede kalıp ve oluşturulma zamanı değiştirilemez.
-- ---------------------------------------------------------------------
create or replace function public.islemler_kural_kontrol()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_kategori text;
begin
  if tg_op = 'UPDATE' then
    new.kalip_kod  := old.kalip_kod;
    new.created_at := old.created_at;
    new.updated_at := now();
  else
    new.created_at := now();
    new.updated_at := null;
  end if;

  select k.kategori into v_kategori
  from public.kaliplar k
  where k.kod = new.kalip_kod;

  if v_kategori is null then
    raise exception 'Geçersiz kalıp kodu: %', new.kalip_kod;
  end if;

  if v_kategori = 'dikey_hamil' and new.cekirdek_no is null then
    raise exception 'Dikey hamillerde çekirdek numarası zorunludur.';
  end if;

  if v_kategori = 'agiz_buzme' then
    new.cekirdek_no := null;
  end if;

  new.personel := btrim(new.personel);
  new.aciklama := nullif(btrim(coalesce(new.aciklama, '')), '');

  return new;
end;
$$;

drop trigger if exists islemler_kural_kontrol on public.islemler;
create trigger islemler_kural_kontrol
  before insert or update on public.islemler
  for each row execute function public.islemler_kural_kontrol();

-- ---------------------------------------------------------------------
-- 4) YARDIMCI: Bir kalıbın en son işlem id'si
--    (RLS politikalarında "sadece son kayıt düzeltilebilir/silinebilir"
--     kuralı için kullanılır.)
-- ---------------------------------------------------------------------
create or replace function public.son_islem_id(p_kalip_kod text)
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select i.id
  from public.islemler i
  where i.kalip_kod = p_kalip_kod
  order by i.created_at desc, i.id desc
  limit 1;
$$;

revoke all on function public.son_islem_id(text) from public;
grant execute on function public.son_islem_id(text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- 5) GÜNCEL DURUM GÖRÜNÜMÜ: Her kalıbın son çekirdeği ve son ölçüsü
-- ---------------------------------------------------------------------
create or replace view public.kalip_durum
with (security_invoker = true)
as
select
  k.kod,
  k.ad,
  k.kategori,
  k.sira,
  s.id          as son_islem_id,
  s.cekirdek_no as son_cekirdek_no,
  s.olcu_mm     as son_olcu_mm,
  s.personel    as son_personel,
  s.aciklama    as son_aciklama,
  s.created_at  as son_islem_tarihi,
  coalesce(c.adet, 0)::integer as islem_sayisi
from public.kaliplar k
left join lateral (
  select i.id, i.cekirdek_no, i.olcu_mm, i.personel, i.aciklama, i.created_at
  from public.islemler i
  where i.kalip_kod = k.kod
  order by i.created_at desc, i.id desc
  limit 1
) s on true
left join lateral (
  select count(*) as adet
  from public.islemler i
  where i.kalip_kod = k.kod
) c on true;

-- ---------------------------------------------------------------------
-- 6) ROW LEVEL SECURITY
--    * Herkes (anon) okuyabilir ve yeni kayıt ekleyebilir.
--    * Sadece ilgili kalıbın EN SON kaydı düzeltilebilir / silinebilir.
--    * Kalıp listesi istemciden değiştirilemez.
-- ---------------------------------------------------------------------
alter table public.kaliplar enable row level security;
alter table public.islemler enable row level security;

drop policy if exists "kaliplar_okuma" on public.kaliplar;
create policy "kaliplar_okuma"
  on public.kaliplar for select
  to anon, authenticated
  using (true);

drop policy if exists "islemler_okuma" on public.islemler;
create policy "islemler_okuma"
  on public.islemler for select
  to anon, authenticated
  using (true);

drop policy if exists "islemler_ekleme" on public.islemler;
create policy "islemler_ekleme"
  on public.islemler for insert
  to anon, authenticated
  with check (
    char_length(btrim(personel)) between 2 and 80
    and olcu_mm > 0
  );

drop policy if exists "islemler_son_kayit_duzeltme" on public.islemler;
create policy "islemler_son_kayit_duzeltme"
  on public.islemler for update
  to anon, authenticated
  using (id = public.son_islem_id(kalip_kod))
  with check (olcu_mm > 0);

drop policy if exists "islemler_son_kayit_silme" on public.islemler;
create policy "islemler_son_kayit_silme"
  on public.islemler for delete
  to anon, authenticated
  using (id = public.son_islem_id(kalip_kod));

-- Yetkiler (RLS ile birlikte çalışır). TRUNCATE RLS'i atladığı için kaldırılır.
revoke all on public.kaliplar from anon, authenticated;
revoke all on public.islemler from anon, authenticated;
revoke all on public.kalip_durum from anon, authenticated;

grant select on public.kaliplar to anon, authenticated;
grant select, insert, update, delete on public.islemler to anon, authenticated;
grant select on public.kalip_durum to anon, authenticated;

-- ---------------------------------------------------------------------
-- 7) REALTIME: Farklı cihazlarda ekranın anlık güncellenmesi için
-- ---------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'islemler'
     ) then
    execute 'alter publication supabase_realtime add table public.islemler';
  end if;
end;
$$;
