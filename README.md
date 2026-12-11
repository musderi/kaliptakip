# Sinerji Yüksek Teknoloji — Kalıp Yönetim Paneli

**kaliptakip.site** · Üretim • Torna Hattı için Hamil & Çekirdek takip paneli.

- **Dikey Hamiller (A–Z, 26 adet):** Her hamile sırayla numaralı çekirdekler işlenir.
  Yeni çekirdek, o hamildeki son ölçünün **+0.1 mm** fazlası ile işlenir.
- **Ağız Büzme Kalıpları (1–20, 20 adet):** Sadece ölçü takibi yapılır (çekirdek no yok).

Site açıldığında (ve her yenilemede) ekran çapraz ikiye bölünür ve iki panelden biri seçilir:

1. **Kalıp Takip Paneli** – aşağıda anlatılan hamil & çekirdek takibi.
2. **Depo ve Bitmiş İş Takip Paneli** (Prototip Bölümü) – ölçü gruplarına göre parça stoku, minimum stok,
   giriş/çıkış ve hareket geçmişi. Panele girerken işlemi yapan kişinin adı ve vardiyası sorulur;
   her işlem geçmişe bu adla kaydedilir.

3. **Kalıp Dış Sevkiyat** (Depo yarısındaki ikinci düğme) – Prototip bölümünden Sıcak Dövme birimine
   ödünç verilen malzemelerin teslim tutanağı.

Tüm panellerde üst bilgideki **Panel Değiştir** düğmesi seçim ekranına döner.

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

## Depo ve Bitmiş İş Takip Paneli

| Özellik | Açıklama |
| --- | --- |
| Ölçü grupları | Uzun 155 MM BT, Uzun 155 MM BB, 155 MM, 152 MM, 122 MM, 105 MM, 81 MM, 60 MM |
| Kategoriler | Dikey Kalıplar, Yatay Kalıplar, Ağız Büzme (her birinde sabit parça listesi) |
| Özet | Kayıtlı toplam stok · Minimum altı · Sayım bekleyen; kritik kalemler grup/kategori düğmelerinde kırmızı rozetle gösterilir |
| Stok tablosu | Stok ve minimum stok yerinde düzenlenir (Enter); adet girip **+ Giriş / − Çıkış** |
| Durum | Sayım bekliyor (stok boş) · Min. yok · **Kritik** (stok < minimum) · Normal |
| Ringler | Yatay Kalıplar'da **Ring 1 / 2 / 3** satırlarına çap seçilir (Ø80–180 mm); "Komple ring seti" = üç ringin tamamı sayılıp çapı seçilince en az stoklu ring kadar set, aksi halde "Ölçü / sayım bekliyor". Çap değişiklikleri de geçmişe yazılır |
| İşlemi yapan | Panele girerken ad + vardiya (Gündüz/Gece) zorunlu; isteğe bağlı açıklama bir sonraki işleme eklenir |
| Excel ve rapor merkezi | Stok dosyası (.xlsx, "Ring çapı (mm)" sütunu dahil) indir → Excel'de düzenle → **Excel / CSV yükle** (onaylı, tek seferde; ring adları değiştirilemez, ring olmayan satıra çap girilemez); tüm hareketler Excel; Yazdır / PDF |
| İşlem geçmişi | Tarih, grup/parça, işlem, personel/vardiya, açıklama, **Hatalı** kutucuğu. Başlıklara tıklayarak filtre: **Tarih** (kaydı olan günler), **Personel / Vardiya**, **Hatalı işlemleri seç**; ayrıca "Yalnızca seçili grup". 15'li sayfalar (« İlk · ‹ · 1 2 3 · › · Son »). Hatalı işareti kaydı değiştirmez, kimin işaretlediğini saklar; tümü Excel'de |
| Çok cihaz | Veriler Supabase'de; değişiklikler tüm cihazlarda anında görünür |

Depo verileri yalnızca veritabanı fonksiyonlarıyla (`depo_stok_hareketi`, `depo_deger_ayarla`,
`depo_excel_uygula`) değiştirilebilir. Böylece her değişiklik atomik olur, stok eksiye düşemez ve
geçmişe kaydedilmeden hiçbir stok değişmez. Excel yüklemesinde tek bir satır bile hatalıysa hiçbir
değişiklik uygulanmaz.

## Kalıp Dış Sevkiyat (Prototip → Sıcak Dövme)

1. Girişte **teslim eden** (Prototip personeli, listeden) ve **teslim alan** (Sıcak Dövme çalışanı) girilir; ikisi de tutanakta, imza alanlarında ve geçmişte yer alır.
2. Malzemeyi **Ölçü grubu → Kategori → Malzeme** sırasıyla depo listesinden seçer, adedi yazar (isteğe bağlı not).
3. Prototip biriminin malzemeye yapıştırdığı etiketin fotoğrafını **Fotoğraf çek / Fotoğraf yükle** ile ekler.
   Fotoğraf tarayıcıda küçültülür (en uzun kenar 1600 px, JPEG ≈ 150–350 KB; boyut sınırı yok) ve telefonun
   yatay/dikey çekim yönü otomatik düzeltilir.
4. 4 maddelik **zimmet ve kullanım şartlarını** okuyup "Okudum, onaylıyorum" der.
5. **PDF'e dönüştür ve kaydet**: kayıt oluşur ve resmi **Kalıp Dış Sevkiyat Zimmet Teslim Tutanağı** (A4) indirilir —
   beyan metni, bilgi tablosu, teslim şartları, imza alanları ve en altta etiket fotoğrafı (yatay fotoğraf 1.
   sayfaya sığar, dikey fotoğraf 2. sayfada tam boy).

**Geçmiş Sevkiyatlar** listesinde (15'li sayfalar) her kaydın fotoğrafı, **Tutanak PDF** düğmesi ve
**Prototip birimi tarafından onayla** ve **Sil** düğmeleri bulunur. Silme onay penceresiyle yapılır; kayıt ve etiket fotoğrafı kalıcı olarak silinir. Onay, onaylayan Prototip personelinin adı ve tarihiyle
kaydedilir ve sonradan indirilen PDF'e işlenir.

### İade ve uygunsuzluk yönetimi (📥 sekmesi)

- **İade türü:** Geçici tahsis iadesi (zimmetteki sevk kayıtlarından seçilir) **veya** Sıcak Dövme ekipman
  parçası (onarım talebi).
- **Uygunluk durumu:** Uygun / Uygunsuz (onarılabilir) / Hurda (ıskarta).
- **Uygunsuzluk bildirimi** (bildiren doldurur): hata türü (hata modu), proses adımı, ekipman / pres no, tespit
  tarihi, çevrim (vuruş) sayısı, olası kök neden (ön değerlendirme), uygunsuzluk tanımı ve 1–4 kanıt fotoğrafı.
  Daha önce girilen hata türleri, kök nedenler ve ekipmanlar öneri olarak gelir.
- **Kök neden analizi (Prototip):** kök neden + uygunsuz ürün kararı (onarım / hurda).
- **Onarım süreci:** Onarım bekliyor → Onarımda → Onarıldı / Hurdaya ayrıldı; ekipman parçası için → Sıcak
  Dövme'ye iade edildi.

**Envanter etkisi** (yalnızca depodan geçici tahsis edilen malzemede; her biri depo geçmişine "Sevkiyat ·" olarak
yazılır): zimmetli sevkte stoktan düşülür · uygun iade stoğa alınır · uygunsuz iade depoda **uygunsuz / onarımda**
(karantina) olarak ayrı tutulur · onarılınca kullanılabilir stoğa geçer · hurda kalıcı olarak düşülür. İade kaydı
olan sevk kaydı silinemez; silinen sevkin düşülen stoğu geri alınır.

### Raporlar (📊 sekmesi)

Tarih aralığı seçilir (Bu ay, Geçen ay, Son 3 ay, Bu yıl, Tümü). Ekranda göstergeler (uygunsuzluk oranı, onarım
bekleyen vb.) ve Pareto dağılımları; **Excel raporu** 6 sayfadır: Özet, Sevk Kayıtları, Malzeme Özeti, İade ve
Uygunsuzluk Kayıtları, **Uygunsuzluk Analizi** (hata türü, kök neden, proses adımı, ekipman, parça ve aya göre
Pareto; ortalama çevrim sayısı ve kullanım süresi ile takım ömrü), Onarım Takibi.

**Terminoloji:** Ekran, PDF ve Excel metinleri KYS (ISO 9001) terimleriyle yazılmıştır: geçici tahsis / zimmet,
uygun / uygunsuz ürün, hata türü (hata modu), proses adımı, kök neden analizi, uygunsuz ürün kararı, onarım,
hurda (ıskarta), izlenebilirlik etiketi, takım ömrü.

Depolama: yalnızca sıkıştırılmış fotoğraf Supabase Storage'daki özel `sevkiyat-fotograflari` kovasında saklanır;
PDF saklanmaz, her indirmede kayıttan yeniden üretilir. PDF yazı tipi `public/fonts` altında, Türkçe karakterli
küçük bir alt kümedir (Liberation Sans, SIL OFL 1.1).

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
   - **Depo**: `depo_kalemler` (8 ölçü grubu × 34 parça = 272 kalem; 155 MM stokları prototipteki değerlerle),
     `depo_hareketler` ve stok fonksiyonları. Bu tablolara istemciden doğrudan yazılamaz.

   - **Sevkiyat**: `sevkiyatlar` tablosu, `sevkiyat_olustur` / `sevkiyat_onayla` fonksiyonları ve etiket
     fotoğrafları için özel `sevkiyat-fotograflari` Storage kovası (yalnızca JPEG, yükleme + okuma politikası).
     Kova SQL ile oluşturulamazsa Supabase → Storage → New bucket ile aynı adla **private** bir kova açın.

   > Daha önce şemayı çalıştırdıysanız dosyanın **tamamını tekrar çalıştırmanız yeterlidir**; mevcut kalıp
   > kayıtlarınıza dokunulmaz, yalnızca eksik depo tabloları eklenir.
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
  layout.tsx          Kök yerleşim, meta bilgiler, arka plan, giriş efekti
  page.tsx            Ana sayfa (PIN kapısı + uygulama)
  globals.css         Tailwind teması, panel seçimi, yazdırma stilleri
components/
  Uygulama.tsx        Panel seçimi ↔ Kalıp / Depo paneli geçişi
  PanelSecici.tsx     Çapraz bölünmüş açılış ekranı
  UstBilgi.tsx        Ortak üst bilgi (logo, hazırlayan, canlı, Panel Değiştir)
  Panel.tsx           Kalıp paneli: veri yükleme, realtime, kayıt/düzelt/sil, Excel
  KalipIzgara.tsx     Kalıp kutucukları
  KalipDetay.tsx      Özet kartları, yeni kayıt formu, işlem geçmişi
  DuzeltModal.tsx     Son kaydı düzeltme penceresi
  PersonelSecici.tsx  Personel açılır menüsü + "Diğer kişi"
  PinKapisi.tsx       Atölye PIN ekranı
  GirisEfekti.tsx     Sinerji açılış animasyonu
  depo/
    DepoPanel.tsx       Depo paneli: özet, grup/kategori, tablo, Excel merkezi, geçmiş
    DepoKalemSatiri.tsx Parça satırı (stok/min düzenleme, giriş/çıkış)
    DepoKimlikModal.tsx İşlemi yapan kişi + vardiya penceresi
lib/
  sabitler.ts         Personel listesi, kalıp listesi
  format.ts           Ölçü çözümleme/biçimleme (+0.1 hesabı)
  veri.ts             Kalıp Supabase sorguları
  excel.ts            Kalıp .xlsx dışa aktarma (ExcelJS)
  depo/               Depo sabitleri, türleri, sorguları (RPC) ve Excel içe/dışa aktarma
supabase/
  schema.sql          Kalıp + depo tabloları, fonksiyonlar, RLS, realtime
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
