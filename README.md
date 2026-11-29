# bilalhocayds

YDS / YOKDIL / YDT odakli, AI destekli ogrenme ve uyelik yonetimi platformu.

## Gelistirme

Gelistirme sunucusunu baslat:

```bash
npm run dev
```

Tarayicida `http://localhost:3000` adresini ac.

## Ortam Degiskenleri

Ornek degiskenler `.env.example` dosyasinda bulunur.

Gerekli temel alanlar:

```env
APP_URL=http://localhost:3000
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=change-me
DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/DB_NAME
PAYTR_MERCHANT_ID=your-merchant-id
PAYTR_MERCHANT_KEY=your-merchant-key
PAYTR_MERCHANT_SALT=your-merchant-salt
PAYTR_IFRAME_BASE_URL=https://www.paytr.com/odeme/guvenli/
CRON_SECRET=change-me
```

## Gunluk Icerik Cron

Gunluk vocabulary, reading ve grammar iceriklerini ogrenci girisi olmadan onceden uretmek icin sunucu tarafinda su endpoint kullanilir:

```bash
POST /api/cron/daily-content
Authorization: Bearer $CRON_SECRET
```

Opsiyonel olarak belirli gun icin `date` query parametresi verilebilir:

```bash
/api/cron/daily-content?date=2026-03-22
```

Production kurulum ve scheduler notlari icin [docs/daily-content-cron-deploy.md](/Users/bilalcelimli/Desktop/bilalhocayds/docs/daily-content-cron-deploy.md) dosyasina bak.

## PayTR Canliya Alma Checklist

Detayli deployment notlari icin [docs/paytr-go-live-checklist.md](/Users/bilalcelimli/Desktop/bilalhocayds/docs/paytr-go-live-checklist.md) dosyasina bak.

1. `APP_URL` ve `NEXTAUTH_URL` degerlerini canli domain ile guncelle.
2. `PAYTR_MERCHANT_ID`, `PAYTR_MERCHANT_KEY` ve `PAYTR_MERCHANT_SALT` alanlarini PayTR panelindeki gercek bilgilerle doldur.
3. Iframe veya token akisi kullaniyorsan `PAYTR_IFRAME_BASE_URL` degerini PayTR dokumanindaki dogru URL ile eslestir.
4. PayTR panelinde basarili odeme donus adresini `/payment/success` olarak, basarisiz odeme donus adresini `/payment/failure` olarak tanimla.
5. PayTR callback adresini `/api/payment/paytr/callback` olarak tanimla.
6. Sunucunun `APP_URL` adresinden PayTR callback endpointine erisebildigini dogrula.
7. Test odemesinde `subo...` ile baslayan siparis referansinin (`SubscriptionOrder`) callback sonrasi `PAID` oldugunu ve aboneligin `ACTIVE` olarak acildigini kontrol et.
8. Basarisiz odemede siparisin `FAILED` oldugunu ve mevcut aboneliklere dokunulmadigini kontrol et.
9. Render saglik kontrolu `/api/health` uzerinden calisir.

## Plan ve Satis Akisi

1. Admin panelinden paketler olusturulur veya guncellenir.
2. Pricing ekraninda kullanici ilgili planin detay sayfasina gider.
3. Satis formu `/api/payment/paytr` uzerinden server-side fiyat dogrulamasi ile odeme baslatir. Bu adimda yalnizca bekleyen bir `SubscriptionOrder` olusur; kullanici hesabina ve aboneliklere dokunulmaz.
4. Misafir satin almada e-posta sifreli bir hesaba aitse once giris yapilmasi istenir.
5. Abonelik yalnizca PayTR'in basarili callback'i ile acilir veya uzatilir (idempotent, tutar kontrollu).
6. Sifresi olmayan alicilara e-postayla tek kullanimlik "sifre belirle" baglantisi gonderilir (`/reset-password`). Sifre baska hicbir yoldan belirlenemez.

## App Mimarisi

- Kanonik uygulama kaynaklari `src/app` altindadir.
- Root `app` klasoru yalnizca Next.js route giris noktalarini barindirir ve mumkun olan yerlerde `src/app` altindaki kanonik dosyalara re-export yapar.
- Kanonik API route kaynaklari `src/app/api` altindadir.
- Root `app/api` klasoru yalnizca route delegasyon katmanidir.
- Serbest kayit akisi `/api/register` uzerindedir. Satin alma sonrasi hesap tamamlama, e-postaya gonderilen tek kullanimlik baglantiyla yapilir; `/api/auth/register` yalnizca bu baglantiyi yeniden gonderir.
- `src/app` altina yeni bir sayfa veya route eklendiginde root `app/` altina da re-export dosyasi eklenmelidir; aksi halde route canlida 404 verir.

## Tip Kontrolu

```bash
npx tsc --noEmit
```
