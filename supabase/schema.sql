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

-- =====================================================================
--  DEPO VE BİTMİŞ İŞ TAKİP PANELİ (Prototip Bölümü)
--  Bu bölüm de tekrar çalıştırılabilir. Stok değişiklikleri yalnızca
--  aşağıdaki fonksiyonlarla yapılır; böylece her değişiklik atomik olur
--  ve mutlaka hareket geçmişine işlenir.
-- =====================================================================

-- ---------------------------------------------------------------------
-- D1) DEPO KALEMLERİ: Ölçü grubu × kategori × parça
-- ---------------------------------------------------------------------
create table if not exists public.depo_kalemler (
  id          bigint generated always as identity primary key,
  olcu_grubu  text not null,
  kategori    text not null check (kategori in ('Dikey Kalıplar', 'Yatay Kalıplar', 'Ağız Büzme')),
  sira        integer not null,
  parca       text not null check (char_length(btrim(parca)) between 1 and 120),
  stok        integer check (stok is null or (stok >= 0 and stok <= 10000000)),
  min_stok    integer check (min_stok is null or (min_stok >= 0 and min_stok <= 10000000)),
  updated_at  timestamptz not null default now(),
  unique (olcu_grubu, kategori, sira)
);

comment on table public.depo_kalemler is 'Depo stok kalemleri. stok = null → henüz sayılmamış.';

with gruplar (olcu_grubu) as (
  values ('Uzun 155 MM BT'), ('Uzun 155 MM BB'), ('155 MM'), ('152 MM'),
         ('122 MM'), ('105 MM'), ('81 MM'), ('60 MM')
),
parcalar (kategori, sira, parca, stok_155, min_155) as (
  values
    ('Dikey Kalıplar', 1,  'Dikey Zımba',                       91, null::integer),
    ('Dikey Kalıplar', 2,  'Ön dolum zımba',                    6,  5),
    ('Dikey Kalıplar', 3,  'Dikey ara maşon',                   7,  3),
    ('Dikey Kalıplar', 4,  'Ön dolum ara maşon',                3,  2),
    ('Dikey Kalıplar', 5,  'Çekirdek',                          5,  2),
    ('Dikey Kalıplar', 6,  'Üst kapak',                         12, 5),
    ('Dikey Kalıplar', 7,  'Sıyırıcı',                          9,  5),
    ('Dikey Kalıplar', 8,  'Hamil',                             2,  5),
    ('Dikey Kalıplar', 9,  'Alt çıkarıcı',                      0,  0),
    ('Dikey Kalıplar', 10, 'Alt çıkarıcı mili',                 19, 4),
    ('Dikey Kalıplar', 11, 'Dikey sıyırıcı piston yatağı',      0,  null),
    ('Dikey Kalıplar', 12, 'Dikey kalıp pabuç',                 0,  null),
    ('Dikey Kalıplar', 13, 'Alt çıkarıcı dayama',               5,  null),
    ('Dikey Kalıplar', 14, 'Yörük dikey ara maşon',             1,  null),
    ('Yatay Kalıplar', 1,  'Yatay zımba',                       19, 10),
    ('Yatay Kalıplar', 2,  'Ara maşon 800',                     20, 3),
    ('Yatay Kalıplar', 3,  'Ara maşon 260',                     2,  5),
    ('Yatay Kalıplar', 4,  'Ring 167',                          0,  5),
    ('Yatay Kalıplar', 5,  'Ring 169',                          11, 5),
    ('Yatay Kalıplar', 6,  'Ring 171',                          41, 5),
    ('Yatay Kalıplar', 7,  'Ring hamili',                       1,  0),
    ('Yatay Kalıplar', 8,  'Yatay pres tabla',                  2,  0),
    ('Yatay Kalıplar', 9,  'Alt mantar',                        3,  1),
    ('Yatay Kalıplar', 10, 'Sıyırıcı',                          8,  5),
    ('Yatay Kalıplar', 11, 'Ring hamili ara uzatma parçası-1',  2,  null),
    ('Yatay Kalıplar', 12, 'Ring hamili ara uzatma parçası-2',  2,  null),
    ('Yatay Kalıplar', 13, 'Yatay sıyırıcı bağlantı mapası',    2,  null),
    ('Ağız Büzme',     1,  'Çekirdek',                          3,  null),
    ('Ağız Büzme',     2,  'Çıkarıcı mil',                      14, null),
    ('Ağız Büzme',     3,  'Çıkarıcı kafa',                     5,  null),
    ('Ağız Büzme',     4,  'Alt tabla',                         3,  null),
    ('Ağız Büzme',     5,  'Üst tabla',                         0,  null),
    ('Ağız Büzme',     6,  'Merkezleme borusu',                 9,  null),
    ('Ağız Büzme',     7,  'Çekirdek hamili',                   4,  null)
)
insert into public.depo_kalemler (olcu_grubu, kategori, sira, parca, stok, min_stok)
select g.olcu_grubu, p.kategori, p.sira, p.parca,
       case when g.olcu_grubu = '155 MM' then p.stok_155 end,
       case when g.olcu_grubu = '155 MM' then p.min_155 end
from gruplar g
cross join parcalar p
on conflict (olcu_grubu, kategori, sira) do nothing;

-- ---------------------------------------------------------------------
-- D1b) RİNGLER (Yatay Kalıplar): "Ring 1/2/3" + ring çapı (Ø80–180 mm)
--      Eski "Ring 167/169/171" satırları bir kez dönüştürülür; çap eski addaki
--      sayıdan alınır. Tekrar çalıştırmak kullanıcının girdiği çapları bozmaz.
-- ---------------------------------------------------------------------
alter table public.depo_kalemler add column if not exists ring_mi boolean not null default false;
alter table public.depo_kalemler add column if not exists ring_capi integer;

-- Bozuk / tamir bekleyen adet (kullanılabilir stoğa dahil değildir)
alter table public.depo_kalemler add column if not exists bozuk_stok integer not null default 0;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'depo_kalemler_bozuk_stok_check') then
    alter table public.depo_kalemler
      add constraint depo_kalemler_bozuk_stok_check check (bozuk_stok >= 0 and bozuk_stok <= 10000000);
  end if;
end;
$$;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'depo_kalemler_ring_capi_check') then
    alter table public.depo_kalemler
      add constraint depo_kalemler_ring_capi_check
      check (ring_capi is null or (ring_mi and ring_capi between 80 and 180));
  end if;
end;
$$;

update public.depo_kalemler
set ring_mi   = true,
    ring_capi = case
                  when substring(parca from '\m(\d{2,3})\M')::integer between 80 and 180
                  then substring(parca from '\m(\d{2,3})\M')::integer
                end,
    parca     = 'Ring ' || (sira - 3),
    updated_at = now()
where kategori = 'Yatay Kalıplar'
  and sira in (4, 5, 6)
  and not ring_mi;

-- "155 çekirdek" parçasının adı tüm ölçü gruplarında "Çekirdek" olarak düzeltildi (prototip v6)
update public.depo_kalemler
set parca = 'Çekirdek', updated_at = now()
where parca ~* '^155\s+çekirdek$';

-- ---------------------------------------------------------------------
-- D2) DEPO HAREKETLERİ: Her giriş / çıkış / düzeltme bir satırdır
-- ---------------------------------------------------------------------
create table if not exists public.depo_hareketler (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  kalem_id    bigint references public.depo_kalemler (id) on delete set null,
  olcu_grubu  text not null,
  kategori    text not null,
  parca       text not null,
  islem       text not null,
  kaynak      text not null default 'panel' check (kaynak in ('panel', 'excel')),
  miktar      integer,
  eski_deger  text,
  yeni_deger  text,
  personel    text not null check (char_length(btrim(personel)) between 2 and 80),
  vardiya     text check (vardiya is null or vardiya in ('Gündüz', 'Gece')),
  aciklama    text check (aciklama is null or char_length(aciklama) <= 500)
);

-- İşlem türleri: giris, cikis, stok, min, ad (parça adı), cap (ring çapı)
alter table public.depo_hareketler drop constraint if exists depo_hareketler_islem_check;
alter table public.depo_hareketler
  add constraint depo_hareketler_islem_check
  check (islem in ('giris', 'cikis', 'stok', 'min', 'ad', 'cap', 'bozuk', 'tamir', 'hurda'));

-- Hareket kaynağı: panel, excel veya dış sevkiyat (çıkış / dönüş / tamir)
alter table public.depo_hareketler drop constraint if exists depo_hareketler_kaynak_check;
alter table public.depo_hareketler
  add constraint depo_hareketler_kaynak_check
  check (kaynak in ('panel', 'excel', 'sevkiyat'));

create index if not exists depo_hareketler_tarih_idx
  on public.depo_hareketler (created_at desc, id desc);

-- Hatalı işlem işareti (geçmişteki kutucuk). Kaydın kendisi değişmez, sadece işaretlenir.
alter table public.depo_hareketler add column if not exists hatali boolean not null default false;
alter table public.depo_hareketler add column if not exists hatali_isaretleyen text;
alter table public.depo_hareketler add column if not exists hatali_tarih timestamptz;

create index if not exists depo_hareketler_personel_idx
  on public.depo_hareketler (personel, created_at desc);
create index if not exists depo_hareketler_hatali_idx
  on public.depo_hareketler (created_at desc) where hatali;

-- Geçmiş tablosundaki başlık filtreleri için seçenek listeleri
create or replace view public.depo_hareket_gunleri
with (security_invoker = true)
as
select (h.created_at at time zone 'Europe/Istanbul')::date as gun, count(*)::integer as adet
from public.depo_hareketler h
group by 1;

create or replace view public.depo_hareket_personelleri
with (security_invoker = true)
as
select h.personel, count(*)::integer as adet
from public.depo_hareketler h
group by 1;

-- ---------------------------------------------------------------------
-- D3) FONKSİYONLAR
-- ---------------------------------------------------------------------
create or replace function public.depo_kisi_kontrol(p_personel text, p_vardiya text)
returns void
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_personel is null or char_length(btrim(p_personel)) not between 2 and 80 then
    raise exception 'İşlem yapmadan önce adınızı girin.';
  end if;
  if p_vardiya is not null and p_vardiya not in ('Gündüz', 'Gece') then
    raise exception 'Geçersiz vardiya: %', p_vardiya;
  end if;
end;
$$;

-- Giriş / çıkış (stoku miktar kadar artırır / azaltır)
create or replace function public.depo_stok_hareketi(
  p_kalem_id bigint,
  p_yon      text,
  p_miktar   integer,
  p_personel text,
  p_vardiya  text default null,
  p_aciklama text default null
)
returns public.depo_kalemler
language plpgsql
security definer
set search_path = ''
as $$
declare
  k public.depo_kalemler;
  v_yeni integer;
begin
  perform public.depo_kisi_kontrol(p_personel, p_vardiya);
  if p_yon not in ('giris', 'cikis') then
    raise exception 'Geçersiz işlem yönü.';
  end if;
  if p_miktar is null or p_miktar <= 0 or p_miktar > 1000000 then
    raise exception 'Geçerli bir adet girin.';
  end if;

  select * into k from public.depo_kalemler where id = p_kalem_id for update;
  if not found then
    raise exception 'Depo kalemi bulunamadı.';
  end if;
  if k.stok is null then
    raise exception 'Önce mevcut stoku girin (% henüz sayılmamış).', k.parca;
  end if;

  v_yeni := k.stok + case when p_yon = 'giris' then p_miktar else -p_miktar end;
  if v_yeni < 0 then
    raise exception 'Çıkış miktarı mevcut stoktan fazla (stok: %).', k.stok;
  end if;

  update public.depo_kalemler set stok = v_yeni, updated_at = now()
  where id = k.id
  returning * into k;

  insert into public.depo_hareketler
    (kalem_id, olcu_grubu, kategori, parca, islem, miktar, eski_deger, yeni_deger, personel, vardiya, aciklama)
  values
    (k.id, k.olcu_grubu, k.kategori, k.parca, p_yon, p_miktar,
     (v_yeni - case when p_yon = 'giris' then p_miktar else -p_miktar end)::text, v_yeni::text,
     btrim(p_personel), p_vardiya, nullif(btrim(coalesce(p_aciklama, '')), ''));

  return k;
end;
$$;

-- Stok, minimum stok veya ring çapını doğrudan ayarlama
-- (p_alan: 'stok' | 'min' | 'cap'; null = sayılmamış / minimum yok / çap seçilmemiş)
create or replace function public.depo_deger_ayarla(
  p_kalem_id bigint,
  p_alan     text,
  p_deger    integer,
  p_personel text,
  p_vardiya  text default null,
  p_aciklama text default null
)
returns public.depo_kalemler
language plpgsql
security definer
set search_path = ''
as $$
declare
  k public.depo_kalemler;
  v_eski integer;
begin
  perform public.depo_kisi_kontrol(p_personel, p_vardiya);
  if p_alan not in ('stok', 'min', 'cap') then
    raise exception 'Geçersiz alan.';
  end if;
  if p_deger is not null and (p_deger < 0 or p_deger > 10000000) then
    raise exception 'Geçerli bir pozitif tam sayı girin.';
  end if;

  select * into k from public.depo_kalemler where id = p_kalem_id for update;
  if not found then
    raise exception 'Depo kalemi bulunamadı.';
  end if;

  if p_alan = 'cap' then
    if not k.ring_mi then
      raise exception 'Ring olmayan parçaya çap girilemez.';
    end if;
    if p_deger is not null and p_deger not between 80 and 180 then
      raise exception 'Ring çapı 80–180 mm arasında olmalı.';
    end if;
  end if;

  v_eski := case p_alan when 'stok' then k.stok when 'min' then k.min_stok else k.ring_capi end;
  if v_eski is not distinct from p_deger then
    return k; -- değişiklik yok
  end if;

  if p_alan = 'stok' then
    update public.depo_kalemler set stok = p_deger, updated_at = now() where id = k.id returning * into k;
  elsif p_alan = 'min' then
    update public.depo_kalemler set min_stok = p_deger, updated_at = now() where id = k.id returning * into k;
  else
    update public.depo_kalemler set ring_capi = p_deger, updated_at = now() where id = k.id returning * into k;
  end if;

  insert into public.depo_hareketler
    (kalem_id, olcu_grubu, kategori, parca, islem, eski_deger, yeni_deger, personel, vardiya, aciklama)
  values
    (k.id, k.olcu_grubu, k.kategori, k.parca, p_alan, v_eski::text, p_deger::text,
     btrim(p_personel), p_vardiya, nullif(btrim(coalesce(p_aciklama, '')), ''));

  return k;
end;
$$;

-- Excel'den toplu güncelleme. p_degisiklikler: [{"id":1,"alan":"stok|min|ad|cap","deger":...}, ...]
-- Tamamı tek işlemde uygulanır; bir satır hatalıysa hiçbiri uygulanmaz.
create or replace function public.depo_excel_uygula(
  p_degisiklikler jsonb,
  p_personel      text,
  p_vardiya       text default null,
  p_aciklama      text default null
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  d jsonb;
  k public.depo_kalemler;
  v_alan text;
  v_sayi integer;
  v_ad text;
  v_eski text;
  v_yeni text;
  v_adet integer := 0;
begin
  perform public.depo_kisi_kontrol(p_personel, p_vardiya);
  if jsonb_typeof(p_degisiklikler) <> 'array' or jsonb_array_length(p_degisiklikler) > 5000 then
    raise exception 'Geçersiz değişiklik listesi.';
  end if;

  for d in select * from jsonb_array_elements(p_degisiklikler) loop
    v_alan := d ->> 'alan';
    select * into k from public.depo_kalemler where id = (d ->> 'id')::bigint for update;
    if not found then
      raise exception 'Satır kodu bulunamadı: %', d ->> 'id';
    end if;

    if v_alan = 'ad' then
      if k.ring_mi then
        raise exception 'Ring adları değiştirilemez: %', k.id;
      end if;
      v_ad := btrim(coalesce(d ->> 'deger', ''));
      if char_length(v_ad) not between 1 and 120 then
        raise exception 'Parça adı boş veya çok uzun: %', k.id;
      end if;
      v_eski := k.parca;
      v_yeni := v_ad;
      continue when v_eski = v_yeni;
      update public.depo_kalemler set parca = v_ad, updated_at = now() where id = k.id;
    elsif v_alan in ('stok', 'min', 'cap') then
      v_sayi := case when d -> 'deger' is null or jsonb_typeof(d -> 'deger') = 'null'
                     then null else (d ->> 'deger')::integer end;
      if v_sayi is not null and (v_sayi < 0 or v_sayi > 10000000) then
        raise exception 'Stok değeri hatalı: %', k.id;
      end if;
      if v_alan = 'cap' then
        if not k.ring_mi then
          raise exception 'Ring olmayan satıra çap girilemez: %', k.id;
        end if;
        if v_sayi is not null and v_sayi not between 80 and 180 then
          raise exception 'Ring çapı 80–180 olmalı: %', k.id;
        end if;
      end if;
      v_eski := (case v_alan when 'stok' then k.stok when 'min' then k.min_stok else k.ring_capi end)::text;
      v_yeni := v_sayi::text;
      continue when v_eski is not distinct from v_yeni;
      if v_alan = 'stok' then
        update public.depo_kalemler set stok = v_sayi, updated_at = now() where id = k.id;
      elsif v_alan = 'min' then
        update public.depo_kalemler set min_stok = v_sayi, updated_at = now() where id = k.id;
      else
        update public.depo_kalemler set ring_capi = v_sayi, updated_at = now() where id = k.id;
      end if;
    else
      raise exception 'Geçersiz alan: %', v_alan;
    end if;

    insert into public.depo_hareketler
      (kalem_id, olcu_grubu, kategori, parca, islem, kaynak, eski_deger, yeni_deger, personel, vardiya, aciklama)
    values
      (k.id, k.olcu_grubu, k.kategori, case when v_alan = 'ad' then v_yeni else k.parca end,
       v_alan, 'excel', v_eski, v_yeni,
       btrim(p_personel), p_vardiya, nullif(btrim(coalesce(p_aciklama, '')), ''));
    v_adet := v_adet + 1;
  end loop;

  return v_adet;
end;
$$;

-- Geçmişteki bir işlemi "hatalı" olarak işaretleme / işareti kaldırma
create or replace function public.depo_hareket_hatali(
  p_hareket_id bigint,
  p_hatali     boolean,
  p_personel   text,
  p_vardiya    text default null
)
returns public.depo_hareketler
language plpgsql
security definer
set search_path = ''
as $$
declare
  h public.depo_hareketler;
begin
  perform public.depo_kisi_kontrol(p_personel, p_vardiya);
  update public.depo_hareketler
  set hatali             = coalesce(p_hatali, false),
      hatali_isaretleyen = case when coalesce(p_hatali, false) then btrim(p_personel) end,
      hatali_tarih       = case when coalesce(p_hatali, false) then now() end
  where id = p_hareket_id
  returning * into h;
  if not found then
    raise exception 'İşlem kaydı bulunamadı.';
  end if;
  return h;
end;
$$;

-- ---------------------------------------------------------------------
-- D4) RLS + YETKİLER: Okuma serbest; yazma sadece fonksiyonlarla
-- ---------------------------------------------------------------------
alter table public.depo_kalemler enable row level security;
alter table public.depo_hareketler enable row level security;

drop policy if exists "depo_kalemler_okuma" on public.depo_kalemler;
create policy "depo_kalemler_okuma"
  on public.depo_kalemler for select
  to anon, authenticated
  using (true);

drop policy if exists "depo_hareketler_okuma" on public.depo_hareketler;
create policy "depo_hareketler_okuma"
  on public.depo_hareketler for select
  to anon, authenticated
  using (true);

revoke all on public.depo_kalemler from anon, authenticated;
revoke all on public.depo_hareketler from anon, authenticated;
grant select on public.depo_kalemler to anon, authenticated;
grant select on public.depo_hareketler to anon, authenticated;
revoke all on public.depo_hareket_gunleri from anon, authenticated;
revoke all on public.depo_hareket_personelleri from anon, authenticated;
grant select on public.depo_hareket_gunleri to anon, authenticated;
grant select on public.depo_hareket_personelleri to anon, authenticated;

revoke all on function public.depo_kisi_kontrol(text, text) from public;
revoke all on function public.depo_stok_hareketi(bigint, text, integer, text, text, text) from public;
revoke all on function public.depo_deger_ayarla(bigint, text, integer, text, text, text) from public;
revoke all on function public.depo_excel_uygula(jsonb, text, text, text) from public;
grant execute on function public.depo_stok_hareketi(bigint, text, integer, text, text, text) to anon, authenticated;
grant execute on function public.depo_deger_ayarla(bigint, text, integer, text, text, text) to anon, authenticated;
grant execute on function public.depo_excel_uygula(jsonb, text, text, text) to anon, authenticated;
revoke all on function public.depo_hareket_hatali(bigint, boolean, text, text) from public;
grant execute on function public.depo_hareket_hatali(bigint, boolean, text, text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- D5) REALTIME
-- ---------------------------------------------------------------------
do $$
declare
  t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['depo_kalemler', 'depo_hareketler'] loop
      if not exists (
        select 1 from pg_publication_tables
        where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
      ) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end;
$$;

-- =====================================================================
--  KALIP DIŞ SEVKİYAT (Prototip → Sıcak Dövme ödünç teslim)
--  Sıcak Dövme çalışanı malzemeyi seçer, etiket fotoğrafını ekler,
--  teslim şartlarını onaylar; kayıt + PDF tutanağı oluşur. Prototip
--  birimi geçmişten "onaylandı" olarak işaretler.
--  Yalnızca sıkıştırılmış fotoğraf saklanır; PDF her seferinde kayıttan
--  yeniden üretilir (depolama şişmez).
-- =====================================================================

create table if not exists public.sevkiyatlar (
  id                   bigint generated always as identity primary key,
  created_at           timestamptz not null default now(),
  kalem_id             bigint references public.depo_kalemler (id) on delete set null,
  olcu_grubu           text not null,
  kategori             text not null,
  parca                text not null,
  ring_capi            integer,
  adet                 integer not null check (adet > 0 and adet <= 100000),
  teslim_eden_birim    text not null default 'Prototip Bölümü',
  teslim_alan_birim    text not null default 'Sıcak Dövme',
  teslim_alan          text not null check (char_length(btrim(teslim_alan)) between 2 and 80),
  aciklama             text check (aciklama is null or char_length(aciklama) <= 500),
  foto_yolu            text not null check (foto_yolu ~ '^[0-9]{4}/[0-9]{2}/[0-9a-f-]{36}\.jpg$'),
  foto_genislik        integer check (foto_genislik is null or foto_genislik between 1 and 10000),
  foto_yukseklik       integer check (foto_yukseklik is null or foto_yukseklik between 1 and 10000),
  sozlesme_surumu      text not null,
  prototip_onay        boolean not null default false,
  prototip_onaylayan   text,
  prototip_onay_tarihi timestamptz
);

comment on table public.sevkiyatlar is 'Prototip bölümünden Sıcak Dövme birimine ödünç kalıp teslimleri.';

create index if not exists sevkiyatlar_tarih_idx on public.sevkiyatlar (created_at desc, id desc);

-- Teslim eden Prototip personeli (girişte seçilir; eski kayıtlarda boş olabilir)
alter table public.sevkiyatlar add column if not exists teslim_eden text;

-- Çıkışta depo stoğundan düşüldü mü (bu özellikten önceki kayıtlarda false)
alter table public.sevkiyatlar add column if not exists stok_dusuldu boolean not null default false;

-- Sevkiyat belge numarası: SVK-YYYY-NNNNN
create or replace function public.sevkiyat_belge_no(p_id bigint, p_tarih timestamptz)
returns text
language sql
immutable
set search_path = ''
as $$
  select 'SVK-' || to_char(p_tarih at time zone 'Europe/Istanbul', 'YYYY') || '-' || lpad(p_id::text, 5, '0');
$$;

-- Dış sevkiyat kaynaklı depo hareketi yazar (yalnızca fonksiyonlar içinden)
create or replace function public.sevkiyat_depo_hareketi(
  k          public.depo_kalemler,
  p_islem    text,
  p_miktar   integer,
  p_eski     integer,
  p_yeni     integer,
  p_personel text,
  p_aciklama text
)
returns void
language sql
set search_path = ''
as $$
  insert into public.depo_hareketler
    (kalem_id, olcu_grubu, kategori, parca, islem, kaynak, miktar, eski_deger, yeni_deger, personel, aciklama)
  values
    (k.id, k.olcu_grubu, k.kategori, k.parca, p_islem, 'sevkiyat', p_miktar, p_eski::text, p_yeni::text,
     btrim(p_personel), left(p_aciklama, 500));
$$;

-- Eski imza (teslim eden parametresi olmayan) kaldırılır
drop function if exists public.sevkiyat_olustur(bigint, integer, text, text, text, integer, integer, text);

-- Yeni sevkiyat kaydı (fotoğraf önce depolamaya yüklenir, yolu buraya verilir)
create or replace function public.sevkiyat_olustur(
  p_kalem_id        bigint,
  p_adet            integer,
  p_teslim_eden     text,
  p_teslim_alan     text,
  p_aciklama        text,
  p_foto_yolu       text,
  p_foto_genislik   integer,
  p_foto_yukseklik  integer,
  p_sozlesme_surumu text
)
returns public.sevkiyatlar
language plpgsql
security definer
set search_path = ''
as $$
declare
  k public.depo_kalemler;
  s public.sevkiyatlar;
begin
  if p_teslim_eden is null or char_length(btrim(p_teslim_eden)) not between 2 and 80 then
    raise exception 'Teslim eden Prototip personelinin adını seçin.';
  end if;
  if p_teslim_alan is null or char_length(btrim(p_teslim_alan)) not between 2 and 80 then
    raise exception 'Teslim alan çalışanın adını girin.';
  end if;
  if p_adet is null or p_adet <= 0 or p_adet > 100000 then
    raise exception 'Geçerli bir adet girin.';
  end if;
  if p_sozlesme_surumu is null or btrim(p_sozlesme_surumu) = '' then
    raise exception 'Zimmet ve kullanım şartları onaylanmadan kayıt oluşturulamaz.';
  end if;
  select * into k from public.depo_kalemler where id = p_kalem_id for update;
  if not found then
    raise exception 'Seçilen malzeme bulunamadı.';
  end if;

  insert into public.sevkiyatlar
    (kalem_id, olcu_grubu, kategori, parca, ring_capi, adet, teslim_eden, teslim_alan, aciklama,
     foto_yolu, foto_genislik, foto_yukseklik, sozlesme_surumu)
  values
    (k.id, k.olcu_grubu, k.kategori, k.parca, case when k.ring_mi then k.ring_capi end, p_adet,
     btrim(p_teslim_eden), btrim(p_teslim_alan), nullif(btrim(coalesce(p_aciklama, '')), ''),
     p_foto_yolu, p_foto_genislik, p_foto_yukseklik, btrim(p_sozlesme_surumu))
  returning * into s;

  -- Depo stoğundan düş (stok sayılmamışsa ya da yetersizse düşülmez, kayıt yine oluşur)
  if k.stok is not null and k.stok >= p_adet then
    update public.depo_kalemler set stok = k.stok - p_adet, updated_at = now() where id = k.id;
    perform public.sevkiyat_depo_hareketi(
      k, 'cikis', p_adet, k.stok, k.stok - p_adet, p_teslim_eden,
      'Zimmetli sevk ' || public.sevkiyat_belge_no(s.id, s.created_at) || ' → ' || btrim(p_teslim_alan) || ' (Sıcak Dövme)');
    update public.sevkiyatlar set stok_dusuldu = true where id = s.id returning * into s;
  end if;
  return s;
end;
$$;

-- Prototip birimi onayı
create or replace function public.sevkiyat_onayla(p_id bigint, p_personel text)
returns public.sevkiyatlar
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.sevkiyatlar;
begin
  if p_personel is null or char_length(btrim(p_personel)) not between 2 and 80 then
    raise exception 'Onaylayan Prototip personelinin adını seçin.';
  end if;
  select * into s from public.sevkiyatlar where id = p_id for update;
  if not found then
    raise exception 'Sevkiyat kaydı bulunamadı.';
  end if;
  if s.prototip_onay then
    raise exception 'Bu sevkiyat zaten % tarafından onaylanmış.', s.prototip_onaylayan;
  end if;
  update public.sevkiyatlar
  set prototip_onay = true, prototip_onaylayan = btrim(p_personel), prototip_onay_tarihi = now()
  where id = p_id
  returning * into s;
  return s;
end;
$$;

-- Sevkiyat kaydını kalıcı olarak silme; silinen kaydın fotoğraf yolunu döndürür
-- (fotoğraf, istemci tarafından Storage API ile ayrıca silinir)
drop function if exists public.sevkiyat_sil(bigint);
create or replace function public.sevkiyat_sil(p_id bigint, p_personel text default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.sevkiyatlar;
  k public.depo_kalemler;
begin
  select * into s from public.sevkiyatlar where id = p_id for update;
  if not found then
    raise exception 'Sevkiyat kaydı bulunamadı (daha önce silinmiş olabilir).';
  end if;
  if to_regclass('public.sevkiyat_donusleri') is not null
     and exists (select 1 from public.sevkiyat_donusleri d where d.sevkiyat_id = p_id) then
    raise exception 'Bu sevk kaydına bağlı iade kaydı var; silinemez.';
  end if;

  -- Çıkışta düşülen stoğu geri ekle
  if s.stok_dusuldu and s.kalem_id is not null then
    select * into k from public.depo_kalemler where id = s.kalem_id for update;
    if found and k.stok is not null then
      update public.depo_kalemler set stok = k.stok + s.adet, updated_at = now() where id = k.id;
      perform public.sevkiyat_depo_hareketi(
        k, 'giris', s.adet, k.stok, k.stok + s.adet,
        coalesce(nullif(btrim(coalesce(p_personel, '')), ''), 'Sistem'),
        'Sevk kaydı ' || public.sevkiyat_belge_no(s.id, s.created_at) || ' silindi, stok geri alındı');
    end if;
  end if;

  delete from public.sevkiyatlar where id = p_id;
  return s.foto_yolu;
end;
$$;

alter table public.sevkiyatlar enable row level security;
drop policy if exists "sevkiyatlar_okuma" on public.sevkiyatlar;
create policy "sevkiyatlar_okuma" on public.sevkiyatlar for select to anon, authenticated using (true);

revoke all on public.sevkiyatlar from anon, authenticated;
grant select on public.sevkiyatlar to anon, authenticated;
revoke all on function public.sevkiyat_olustur(bigint, integer, text, text, text, text, integer, integer, text) from public;
revoke all on function public.sevkiyat_onayla(bigint, text) from public;
grant execute on function public.sevkiyat_olustur(bigint, integer, text, text, text, text, integer, integer, text) to anon, authenticated;
grant execute on function public.sevkiyat_onayla(bigint, text) to anon, authenticated;
revoke all on function public.sevkiyat_sil(bigint, text) from public;
grant execute on function public.sevkiyat_sil(bigint, text) to anon, authenticated;
revoke all on function public.sevkiyat_depo_hareketi(public.depo_kalemler, text, integer, integer, integer, text, text) from public;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'sevkiyatlar'
     ) then
    execute 'alter publication supabase_realtime add table public.sevkiyatlar';
  end if;
end;
$$;

-- Etiket fotoğrafları için özel (public olmayan) depolama kovası.
-- Yalnızca Supabase'de (storage şeması varsa) çalışır. Fotoğraflar tarayıcıda
-- sıkıştırılıp (en uzun kenar 1600 px, JPEG) yüklenir; 5 MB yalnızca güvenlik tavanıdır.
do $$
begin
  if to_regclass('storage.buckets') is null then
    raise notice 'storage şeması yok, fotoğraf kovası atlandı (yerel test)';
    return;
  end if;

  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('sevkiyat-fotograflari', 'sevkiyat-fotograflari', false, 5242880, array['image/jpeg'])
  on conflict (id) do nothing;

  drop policy if exists "sevkiyat_foto_okuma" on storage.objects;
  create policy "sevkiyat_foto_okuma" on storage.objects
    for select to anon, authenticated
    using (bucket_id = 'sevkiyat-fotograflari');

  drop policy if exists "sevkiyat_foto_yukleme" on storage.objects;
  create policy "sevkiyat_foto_yukleme" on storage.objects
    for insert to anon, authenticated
    with check (bucket_id = 'sevkiyat-fotograflari' and name ~ '^[0-9]{4}/[0-9]{2}/[0-9a-f-]{36}\.jpg$');

  -- Silinen sevkiyatların fotoğrafları da kaldırılabilsin (depolama şişmesin)
  drop policy if exists "sevkiyat_foto_silme" on storage.objects;
  create policy "sevkiyat_foto_silme" on storage.objects
    for delete to anon, authenticated
    using (bucket_id = 'sevkiyat-fotograflari');
end;
$$;

-- =====================================================================
--  SEVKİYAT DÖNÜŞLERİ, BOZUK PARÇALAR VE TAMİR TAKİBİ
--  * Ödünç verilen malzemenin dönüşü: sağlam / bozuk / hurda
--  * Presin kendi tamir edilecek parçaları (sevkiyata bağlı değil)
--  Bozulma "hikâyesi" 5N1K yapısında tutulur; arıza türü ve nedenleri
--  parçayı getiren kişi yazar (daha önce yazılanlar öneri olarak gelir).
--  Depo etkisi (yalnızca depodan ödünç verilen malzemede):
--    sağlam → stok'a eklenir   bozuk → bozuk_stok'a eklenir
--    tamir edildi → bozuk_stok'tan stok'a   hurda → kalıcı olarak düşer
-- =====================================================================

create table if not exists public.sevkiyat_donusleri (
  id                   bigint generated always as identity primary key,
  created_at           timestamptz not null default now(),
  kaynak               text not null check (kaynak in ('sevkiyat', 'pres')),
  sevkiyat_id          bigint references public.sevkiyatlar (id) on delete restrict,
  kalem_id             bigint references public.depo_kalemler (id) on delete set null,
  olcu_grubu           text,
  kategori             text,
  parca                text not null check (char_length(btrim(parca)) between 1 and 120),
  ring_capi            integer,
  adet                 integer not null check (adet > 0 and adet <= 100000),
  durum                text not null check (durum in ('saglam', 'bozuk', 'hurda')),
  getiren              text not null check (char_length(btrim(getiren)) between 2 and 80),
  teslim_alan          text not null check (char_length(btrim(teslim_alan)) between 2 and 80),
  -- Bozulma hikâyesi (5N1K)
  ariza_turu           text check (ariza_turu is null or char_length(ariza_turu) <= 80),
  surec_asamasi        text check (surec_asamasi is null or char_length(surec_asamasi) <= 80),
  makine               text check (makine is null or char_length(makine) <= 80),
  olay_tarihi          date,
  vurus_sayisi         integer check (vurus_sayisi is null or (vurus_sayisi >= 0 and vurus_sayisi <= 100000000)),
  olasi_neden          text check (olasi_neden is null or char_length(olasi_neden) <= 120),
  hikaye               text check (hikaye is null or char_length(hikaye) <= 3000),
  fotolar              text[] not null default '{}',
  stok_islendi         boolean not null default false,
  -- Prototip değerlendirmesi
  kok_neden            text check (kok_neden is null or char_length(kok_neden) <= 120),
  karar                text check (karar is null or karar in ('tamir', 'hurda')),
  degerlendirme_notu   text check (degerlendirme_notu is null or char_length(degerlendirme_notu) <= 1000),
  degerlendiren        text,
  degerlendirme_tarihi timestamptz,
  -- Tamir süreci
  tamir_durumu         text check (tamir_durumu is null or tamir_durumu in
                         ('beklemede', 'tamirde', 'tamir_edildi', 'hurda', 'teslim_edildi')),
  tamir_notu           text check (tamir_notu is null or char_length(tamir_notu) <= 1000),
  tamir_guncelleyen    text,
  tamir_tarihi         timestamptz,
  check (kaynak = 'pres' or sevkiyat_id is not null)
);

comment on table public.sevkiyat_donusleri is 'Dış sevkiyat iadeleri ve uygunsuzluk kayıtları, onarım takibi.';

create index if not exists sevkiyat_donusleri_tarih_idx on public.sevkiyat_donusleri (created_at desc, id desc);
create index if not exists sevkiyat_donusleri_sevkiyat_idx on public.sevkiyat_donusleri (sevkiyat_id);

-- Sevkiyat listesi + dönüş özetleri (dışarıda kalan adet)
drop view if exists public.sevkiyat_listesi;
create view public.sevkiyat_listesi
with (security_invoker = true)
as
select
  s.*,
  coalesce(d.saglam, 0)::integer as iade_saglam,
  coalesce(d.bozuk, 0)::integer  as iade_bozuk,
  coalesce(d.hurda, 0)::integer  as iade_hurda,
  (s.adet - coalesce(d.toplam, 0))::integer as disarida,
  d.son_donus
from public.sevkiyatlar s
left join lateral (
  select
    sum(x.adet) filter (where x.durum = 'saglam') as saglam,
    sum(x.adet) filter (where x.durum = 'bozuk')  as bozuk,
    sum(x.adet) filter (where x.durum = 'hurda')  as hurda,
    sum(x.adet) as toplam,
    max(x.created_at) as son_donus
  from public.sevkiyat_donusleri x
  where x.sevkiyat_id = s.id
) d on true;

-- Formlardaki öneriler: daha önce yazılmış arıza türü, neden, makine, süreç
create or replace view public.donus_secenekleri
with (security_invoker = true)
as
select 'ariza'::text as alan, ariza_turu as deger, count(*)::integer as adet
  from public.sevkiyat_donusleri where ariza_turu is not null group by ariza_turu
union all
select 'neden', v, count(*)::integer from (
  select olasi_neden as v from public.sevkiyat_donusleri where olasi_neden is not null
  union all
  select kok_neden from public.sevkiyat_donusleri where kok_neden is not null
) n group by v
union all
select 'makine', makine, count(*)::integer from public.sevkiyat_donusleri where makine is not null group by makine
union all
select 'surec', surec_asamasi, count(*)::integer from public.sevkiyat_donusleri where surec_asamasi is not null group by surec_asamasi;

-- Dönüş / bozuk parça kaydı
create or replace function public.donus_kaydet(
  p_kaynak        text,
  p_sevkiyat_id   bigint,
  p_parca         text,
  p_olcu_grubu    text,
  p_adet          integer,
  p_durum         text,
  p_getiren       text,
  p_teslim_alan   text,
  p_ariza_turu    text,
  p_surec_asamasi text,
  p_makine        text,
  p_olay_tarihi   date,
  p_vurus_sayisi  integer,
  p_olasi_neden   text,
  p_hikaye        text,
  p_fotolar       text[]
)
returns public.sevkiyat_donusleri
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.sevkiyatlar;
  k public.depo_kalemler;
  d public.sevkiyat_donusleri;
  v_kalan integer;
  v_belge text;
  v_islendi boolean := false;
  v_temiz text[];
  t text;
begin
  if p_kaynak not in ('sevkiyat', 'pres') then raise exception 'Geçersiz kaynak.'; end if;
  if p_durum not in ('saglam', 'bozuk', 'hurda') then raise exception 'Geçersiz durum.'; end if;
  if p_getiren is null or char_length(btrim(p_getiren)) not between 2 and 80 then
    raise exception 'Bildiren Sıcak Dövme çalışanının adını girin.';
  end if;
  if p_teslim_alan is null or char_length(btrim(p_teslim_alan)) not between 2 and 80 then
    raise exception 'Teslim alan Prototip personelini seçin.';
  end if;
  if p_adet is null or p_adet <= 0 or p_adet > 100000 then raise exception 'Geçerli bir adet girin.'; end if;

  -- Fotoğraflar: en fazla 4, yalnızca kovadaki geçerli yollar
  v_temiz := coalesce(p_fotolar, '{}');
  if array_length(v_temiz, 1) > 4 then raise exception 'En fazla 4 fotoğraf eklenebilir.'; end if;
  foreach t in array v_temiz loop
    if t !~ '^[0-9]{4}/[0-9]{2}/[0-9a-f-]{36}\.jpg$' then raise exception 'Geçersiz fotoğraf yolu.'; end if;
  end loop;

  if p_durum in ('bozuk', 'hurda') then
    if p_ariza_turu is null or btrim(p_ariza_turu) = '' then
      raise exception 'Hata türünü (hata modu) girin.';
    end if;
    if p_hikaye is null or char_length(btrim(p_hikaye)) < 10 then
      raise exception 'Uygunsuzluk tanımını en az bir cümleyle yazın.';
    end if;
    if coalesce(array_length(v_temiz, 1), 0) = 0 then
      raise exception 'Uygunsuz ürün için en az bir kanıt fotoğrafı ekleyin.';
    end if;
  end if;

  if p_kaynak = 'pres' then
    if p_durum = 'saglam' then raise exception 'Ekipman parçası onarım talebi için uygun iade kaydı açılamaz.'; end if;
    if p_parca is null or char_length(btrim(p_parca)) not between 2 and 120 then
      raise exception 'Parça tanımını / kodunu girin.';
    end if;
  else
    select * into s from public.sevkiyatlar where id = p_sevkiyat_id for update;
    if not found then raise exception 'Sevkiyat kaydı bulunamadı.'; end if;
    select s.adet - coalesce(sum(x.adet), 0) into v_kalan
      from public.sevkiyat_donusleri x where x.sevkiyat_id = s.id;
    if p_adet > v_kalan then
      raise exception 'Bu sevk kaydından zimmette kalan adet %; daha fazlası iade olarak girilemez.', v_kalan;
    end if;
    v_belge := public.sevkiyat_belge_no(s.id, s.created_at);

    -- Depo etkisi
    if s.kalem_id is not null then
      select * into k from public.depo_kalemler where id = s.kalem_id for update;
      if found then
        v_islendi := true;
        -- Çıkışta düşülmemişse (eski kayıt) bozuk/hurda parça önce sağlam stoktan düşülür
        if not s.stok_dusuldu and p_durum in ('bozuk', 'hurda') and k.stok is not null and k.stok >= p_adet then
          update public.depo_kalemler set stok = k.stok - p_adet, updated_at = now() where id = k.id;
          perform public.sevkiyat_depo_hareketi(k, case when p_durum = 'hurda' then 'hurda' else 'cikis' end,
            p_adet, k.stok, k.stok - p_adet, p_teslim_alan,
            v_belge || ' ' || case when p_durum = 'hurda' then 'hurda iadesi' else 'uygunsuz iade' end ||
            ': kullanılabilir stoktan düşüldü');
          k.stok := k.stok - p_adet;
        end if;

        if p_durum = 'saglam' and s.stok_dusuldu and k.stok is not null then
          update public.depo_kalemler set stok = k.stok + p_adet, updated_at = now() where id = k.id;
          perform public.sevkiyat_depo_hareketi(k, 'giris', p_adet, k.stok, k.stok + p_adet, p_teslim_alan,
            v_belge || ' uygun iade (' || btrim(p_getiren) || ')');
        elsif p_durum = 'bozuk' then
          update public.depo_kalemler set bozuk_stok = k.bozuk_stok + p_adet, updated_at = now() where id = k.id;
          perform public.sevkiyat_depo_hareketi(k, 'bozuk', p_adet, k.bozuk_stok, k.bozuk_stok + p_adet, p_teslim_alan,
            v_belge || ' uygunsuz iade: ' || btrim(p_ariza_turu) || ' (' || btrim(p_getiren) || ')');
        elsif p_durum = 'hurda' and s.stok_dusuldu then
          perform public.sevkiyat_depo_hareketi(k, 'hurda', p_adet, null, null, p_teslim_alan,
            v_belge || ' hurda iadesi: ' || btrim(p_ariza_turu) || ' (stoktan sevkte düşülmüştü)');
        end if;
      end if;
    end if;
  end if;

  insert into public.sevkiyat_donusleri
    (kaynak, sevkiyat_id, kalem_id, olcu_grubu, kategori, parca, ring_capi, adet, durum, getiren, teslim_alan,
     ariza_turu, surec_asamasi, makine, olay_tarihi, vurus_sayisi, olasi_neden, hikaye, fotolar,
     stok_islendi, tamir_durumu)
  values
    (p_kaynak,
     case when p_kaynak = 'sevkiyat' then s.id end,
     case when p_kaynak = 'sevkiyat' then s.kalem_id end,
     case when p_kaynak = 'sevkiyat' then s.olcu_grubu else nullif(btrim(coalesce(p_olcu_grubu, '')), '') end,
     case when p_kaynak = 'sevkiyat' then s.kategori end,
     case when p_kaynak = 'sevkiyat' then s.parca else btrim(p_parca) end,
     case when p_kaynak = 'sevkiyat' then s.ring_capi end,
     p_adet, p_durum, btrim(p_getiren), btrim(p_teslim_alan),
     nullif(btrim(coalesce(p_ariza_turu, '')), ''), nullif(btrim(coalesce(p_surec_asamasi, '')), ''),
     nullif(btrim(coalesce(p_makine, '')), ''), p_olay_tarihi, p_vurus_sayisi,
     nullif(btrim(coalesce(p_olasi_neden, '')), ''), nullif(btrim(coalesce(p_hikaye, '')), ''), v_temiz,
     v_islendi,
     case p_durum when 'bozuk' then 'beklemede' when 'hurda' then 'hurda' end)
  returning * into d;
  return d;
end;
$$;

-- Tamir süreci: beklemede → tamirde → tamir edildi / hurda; presin parçası → teslim edildi
create or replace function public.donus_tamir_guncelle(p_id bigint, p_durum text, p_not text, p_personel text)
returns public.sevkiyat_donusleri
language plpgsql
security definer
set search_path = ''
as $$
declare
  d public.sevkiyat_donusleri;
  k public.depo_kalemler;
  v_belge text;
begin
  if p_personel is null or char_length(btrim(p_personel)) not between 2 and 80 then
    raise exception 'İşlemi yapan Prototip personelini seçin.';
  end if;
  select * into d from public.sevkiyat_donusleri where id = p_id for update;
  if not found then raise exception 'Kayıt bulunamadı.'; end if;

  if not (
    (d.tamir_durumu = 'beklemede' and p_durum in ('tamirde', 'tamir_edildi', 'hurda')) or
    (d.tamir_durumu = 'tamirde' and p_durum in ('tamir_edildi', 'hurda')) or
    (d.tamir_durumu = 'tamir_edildi' and p_durum = 'teslim_edildi' and d.kaynak = 'pres')
  ) then
    raise exception 'Bu kayıt için geçersiz onarım adımı.';
  end if;

  -- Depodaki bozuk stoğun güncellenmesi (yalnızca depodan ödünç verilen parçalar)
  if d.kaynak = 'sevkiyat' and d.stok_islendi and d.kalem_id is not null and p_durum in ('tamir_edildi', 'hurda') then
    select * into k from public.depo_kalemler where id = d.kalem_id for update;
    if found then
      select public.sevkiyat_belge_no(s.id, s.created_at) into v_belge from public.sevkiyatlar s where s.id = d.sevkiyat_id;
      if p_durum = 'tamir_edildi' then
        update public.depo_kalemler
        set bozuk_stok = greatest(k.bozuk_stok - d.adet, 0),
            stok = case when k.stok is null then null else k.stok + d.adet end,
            updated_at = now()
        where id = k.id;
        perform public.sevkiyat_depo_hareketi(k, 'tamir', d.adet, k.stok,
          case when k.stok is null then null else k.stok + d.adet end, p_personel,
          coalesce(v_belge, '') || ' onarıldı, uygunsuz stoktan kullanılabilir stoğa');
      else
        update public.depo_kalemler set bozuk_stok = greatest(k.bozuk_stok - d.adet, 0), updated_at = now()
        where id = k.id;
        perform public.sevkiyat_depo_hareketi(k, 'hurda', d.adet, k.bozuk_stok, greatest(k.bozuk_stok - d.adet, 0),
          p_personel, coalesce(v_belge, '') || ' hurdaya ayrıldı (uygunsuz stoktan kalıcı düşüldü)');
      end if;
    end if;
  end if;

  update public.sevkiyat_donusleri
  set tamir_durumu = p_durum,
      tamir_notu = coalesce(nullif(btrim(coalesce(p_not, '')), ''), tamir_notu),
      tamir_guncelleyen = btrim(p_personel),
      tamir_tarihi = now(),
      karar = case when p_durum = 'hurda' then 'hurda' when p_durum in ('tamirde', 'tamir_edildi') then 'tamir' else karar end
  where id = p_id
  returning * into d;
  return d;
end;
$$;

-- Prototip değerlendirmesi: kesin kök neden ve karar (hurda kararı hemen uygulanır)
create or replace function public.donus_degerlendir(
  p_id        bigint,
  p_kok_neden text,
  p_karar     text,
  p_not       text,
  p_personel  text
)
returns public.sevkiyat_donusleri
language plpgsql
security definer
set search_path = ''
as $$
declare
  d public.sevkiyat_donusleri;
begin
  if p_personel is null or char_length(btrim(p_personel)) not between 2 and 80 then
    raise exception 'Kök neden analizini yapan Prototip personelini seçin.';
  end if;
  if p_kok_neden is null or btrim(p_kok_neden) = '' then raise exception 'Kök nedeni yazın.'; end if;
  if p_karar not in ('tamir', 'hurda') then raise exception 'Uygunsuz ürün kararını seçin: onarım veya hurda.'; end if;
  select * into d from public.sevkiyat_donusleri where id = p_id for update;
  if not found then raise exception 'Kayıt bulunamadı.'; end if;
  if d.durum = 'saglam' then raise exception 'Uygun iade için kök neden analizi gerekmez.'; end if;

  update public.sevkiyat_donusleri
  set kok_neden = btrim(p_kok_neden), karar = p_karar,
      degerlendirme_notu = nullif(btrim(coalesce(p_not, '')), ''),
      degerlendiren = btrim(p_personel), degerlendirme_tarihi = now()
  where id = p_id
  returning * into d;

  if p_karar = 'hurda' and d.tamir_durumu in ('beklemede', 'tamirde') then
    d := public.donus_tamir_guncelle(p_id, 'hurda', p_not, p_personel);
  end if;
  return d;
end;
$$;

alter table public.sevkiyat_donusleri enable row level security;
drop policy if exists "sevkiyat_donusleri_okuma" on public.sevkiyat_donusleri;
create policy "sevkiyat_donusleri_okuma" on public.sevkiyat_donusleri for select to anon, authenticated using (true);

revoke all on public.sevkiyat_donusleri from anon, authenticated;
grant select on public.sevkiyat_donusleri to anon, authenticated;
revoke all on public.sevkiyat_listesi from anon, authenticated;
grant select on public.sevkiyat_listesi to anon, authenticated;
revoke all on public.donus_secenekleri from anon, authenticated;
grant select on public.donus_secenekleri to anon, authenticated;

revoke all on function public.donus_kaydet(text, bigint, text, text, integer, text, text, text, text, text, text, date, integer, text, text, text[]) from public;
revoke all on function public.donus_tamir_guncelle(bigint, text, text, text) from public;
revoke all on function public.donus_degerlendir(bigint, text, text, text, text) from public;
grant execute on function public.donus_kaydet(text, bigint, text, text, integer, text, text, text, text, text, text, date, integer, text, text, text[]) to anon, authenticated;
grant execute on function public.donus_tamir_guncelle(bigint, text, text, text) to anon, authenticated;
grant execute on function public.donus_degerlendir(bigint, text, text, text, text) to anon, authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'sevkiyat_donusleri'
     ) then
    execute 'alter publication supabase_realtime add table public.sevkiyat_donusleri';
  end if;
end;
$$;
