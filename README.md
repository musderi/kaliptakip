# Sinerji Yüksek Teknoloji — Kalıp Yönetim Paneli

**kaliptakip.site** · Üretim • Torna Hattı için Hamil & Çekirdek takip paneli.

- **Dikey Hamiller (A–Z, 26 adet):** Her hamile sırayla numaralı çekirdekler işlenir.
  Yeni çekirdek, o hamildeki son ölçünün **+0.1 mm** fazlası ile işlenir.
- **Ağız Büzme Kalıpları (1–20, 20 adet):** Sadece ölçü takibi yapılır (çekirdek no yok).

Teknoloji: **Next.js 16 (App Router) + React 19 + Tailwind CSS 4 + Supabase (PostgreSQL)**, Vercel'de yayın.

---

## Özellikler

| Özellik | Açıklama |
| --- | --- |
| Kategori sekmeleri + ızgara | Her kutucukta son çekirdek no ve güncel ölçü anlık görünür |
| Özet kartları | Son Takılan Çekirdek · Anlık Mevcut Ölçü · Sonraki Hedef Ölçü (+0,1 mm) |
| Akıllı kayıt formu | Çekirdek no **+1**, ölçü **+0.1 mm** otomatik önerilir; elle düzenlenebilir; virgül/nokta kabul edilir |
| Hatalı giriş koruması | Ölçü düşerse, 1 mm'den fazla artarsa veya çekirdek no geriye giderse onay istenir |
| Çok cihaz desteği | Supabase Realtime ile diğer cihazlardaki kayıtlar anında görünür; aynı anda iki cihazdan kayıt girilirse çakışma uyarısı verilir |
| İşlem geçmişi | En yeniden en eskiye, ölçü farkı (+0.1) rozetiyle; **yalnızca son kayıt** düzeltilebilir/silinebilir (veritabanı RLS ile de zorunlu) |
| Personel seçimi | 8 kayıtlı personel + "Diğer kişi" (elle isim). Seçim cihazda hatırlanır |
| Excel'e Aktar | İki sayfalı `.xlsx`: **Güncel Durum** ve **İşlem Geçmişi** (Türkçe karakter sorunsuz) |
| Sinerji giriş efekti | Lacivert açılış ekranı, dönen halka ve beliren logo; tarayıcı oturumu başına bir kez gösterilir (dokununca geçilir) |
| Atölye PIN'i | `NEXT_PUBLIC_ATOLYE_PIN` tanımlıysa giriş ekranı gösterilir |
| Mobil uyumlu | Telefonda kutucuğa dokununca detay bölümüne kayar, geçmiş kart görünümünde listelenir |

---

## 1) Supabase Kurulumu

1. [supabase.com](https://supabase.com) üzerinde yeni proje oluşturun.
2. **SQL Editor** → [`supabase/schema.sql`](supabase/schema.sql) dosyasının tamamını yapıştırıp **Run** deyin.
   Script tekrar çalıştırılabilir; şunları oluşturur:
   - `kaliplar` tablosu (46 kalıp otomatik eklenir)
   - `islemler` tablosu (tarihli çekirdek/ölçü kayıtları)
   - `kalip_durum` görünümü (her kalıbın son durumu)
   - İş kuralı tetikleyicisi (hamillerde çekirdek no zorunlu, tarih sunucudan atanır)
   - **RLS politikaları**: okuma + ekleme serbest; düzeltme/silme yalnızca kalıbın **en son** kaydında; kalıp listesi değiştirilemez
   - Realtime yayını (`supabase_realtime`) için `islemler` tablosu
3. **Project Settings → API** sayfasından *Project URL* ve *anon public* anahtarını alın.

## 2) Ortam Değişkenleri

`.env.example` dosyasını `.env.local` olarak kopyalayın:

```bash
cp .env.example .env.local
```

```env
NEXT_PUBLIC_SUPABASE_URL=https://<proje-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-public-key>
NEXT_PUBLIC_ATOLYE_PIN=1234
```

> `NEXT_PUBLIC_ATOLYE_PIN` boş bırakılırsa PIN ekranı gösterilmez.

## 3) Yerelde Çalıştırma

```bash
npm install
```

```bash
npm run dev
```

Tarayıcıda `http://localhost:3000` adresini açın.

## 4) Vercel'e Yayınlama (kaliptakip.site)

1. Vercel → **Add New Project** → bu GitHub reposunu içe aktarın (Framework: Next.js otomatik algılanır).
2. **Settings → Environment Variables** bölümüne yukarıdaki 3 değişkeni ekleyin (Production + Preview).
3. **Deploy**. Değişkenleri sonradan eklerseniz/değiştirirseniz **Redeploy** yapın
   (`NEXT_PUBLIC_*` değerleri build sırasında koda gömülür).
4. **Settings → Domains** → `kaliptakip.site` ekleyin ve alan adı sağlayıcınızda Vercel'in gösterdiği DNS kayıtlarını girin.

---

## Proje Yapısı

```
app/
  layout.tsx          Kök yerleşim, meta bilgiler
  page.tsx            Ana sayfa (PIN kapısı + panel)
  globals.css         Tailwind + koyu tema renkleri
components/
  Panel.tsx           Ana ekran: veri yükleme, realtime, kayıt/düzelt/sil, Excel
  KalipIzgara.tsx     Kalıp kutucukları
  KalipDetay.tsx      Özet kartları, yeni kayıt formu, işlem geçmişi
  DuzeltModal.tsx     Son kaydı düzeltme penceresi
  PersonelSecici.tsx  Personel açılır menüsü + "Diğer kişi"
  PinKapisi.tsx       Atölye PIN ekranı
lib/
  sabitler.ts         Personel listesi, kalıp listesi
  format.ts           Ölçü çözümleme/biçimleme (+0.1 hesabı)
  veri.ts             Supabase sorguları
  excel.ts            .xlsx dışa aktarma (ExcelJS)
supabase/
  schema.sql          Tablolar, görünüm, tetikleyici, RLS, realtime
```

## Renk Paleti

Tasarım iki paletin birleşimidir; tüm renkler `app/globals.css` içindeki `@theme` bloğunda tanımlıdır.

Sayfa zemini fabrika binası fotoğrafıdır (`public/arka-plan.jpg`); üzerinde okunurluk için lacivert-mor yarı saydam bir perde vardır (`.arka-plan`, `app/globals.css`). Fotoğrafı değiştirmek için aynı adla yeni bir görsel koymanız yeterlidir.

| Kaynak | Renk | Kullanım |
| --- | --- | --- |
| Lapis Velvet Evening | `#081849` | Kartların ve giriş kutularının lacivert zemini, zemin üzerindeki başlıklar |
| Lapis Velvet Evening | `#213885` | Seçili kutucuk, aktif sekme geçişi, Excel başlık satırı |
| Lapis Velvet Evening | `#ECDFD2` | Kart içi ana metin (krem) |
| Lapis Velvet Evening | `#CCCACC` | İkincil metinlerin türetildiği gri |
| Lapis Velvet Evening | `#5F3475` / `#893172` | Hedef ölçü kartı, başlık altı çizgi, zemin ışıltıları |
| sinerjitech.com | `#3048CC` | Ana vurgu: Kaydet butonu, aktif sekme, odak çerçeveleri |
| sinerjitech.com | `#171759` | Giriş efekti zemini |
| sinerjitech.com | `#1F347F` | Logo (`public/sinerji-logo.svg`) |

## Güvenlik Notu

`NEXT_PUBLIC_` ile başlayan değişkenler tarayıcıya gönderilir. Atölye PIN'i yetkisiz kişilerin
paneli kolayca açmasını engelleyen **pratik bir kapıdır**, gerçek kimlik doğrulama değildir.
Veri bütünlüğü Supabase tarafında RLS, CHECK kısıtları ve tetikleyicilerle korunur (yalnızca son
kayıt silinebilir, kalıp listesi değiştirilemez, TRUNCATE kapalı). Daha sıkı erişim kontrolü
gerekirse Supabase Auth eklenip politikalar `authenticated` rolüyle sınırlandırılabilir.
