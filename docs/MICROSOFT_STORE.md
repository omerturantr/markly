# Markly'yi Microsoft Store'da yayınlama

Bu rehber, Markly'nin Microsoft Store'a ilk kez gönderilmesini ve sonraki güncellemeleri adım adım
anlatır. Paketleme ve metinler hazır; Partner Center'daki işlemleri hesap sahibi yapar.

**Hazır olanlar**

| Ne                                              | Nerede                                                     |
| ----------------------------------------------- | ---------------------------------------------------------- |
| Store paketi (`.appx`, MSIX)                    | Her sürümde GitHub Actions'ta otomatik derlenir (aşağıda)  |
| Store kutucuk ve logo görselleri                | `apps/desktop/resources/appx/`                             |
| Ekran görüntüleri (1920×1080)                   | `apps/desktop/store/screenshots/`                          |
| Açıklama, özellikler, arama terimleri (TR + EN) | `docs/store/listing.md`                                    |
| Gizlilik politikası                             | https://github.com/omerturantr/markly/blob/main/PRIVACY.md |

---

## 1. Geliştirici hesabı (bir kez, ücretsiz)

1. https://storedeveloper.microsoft.com adresine gidin → **Get started for free**.
2. **Individual developer** seçin, kişisel Microsoft hesabınızla giriş yapın.
3. Kimlik doğrulamasını (kimlik belgesi + selfie) tamamlayın. Onay genelde kısa sürer.

## 2. Uygulama adını ayırın (bir kez)

1. Partner Center → **Apps and games** → **New product** → **MSIX or PWA app**.
2. Ad olarak **Markly** yazın. Alınmışsa örneğin **Markly – Screen Marker** deneyin.
3. Ürün sayfasında **Product management → Product identity** bölümünü açın ve şu üç değeri kopyalayın:
   - `Package/Identity/Name` (ör. `12345OmerTuran.Markly`)
   - `Package/Identity/Publisher` (ör. `CN=ABCD1234-...`)
   - `Package/Properties/PublisherDisplayName` (ör. `Ömer Turan`)

## 3. Kimliği projeye girin (bir kez)

`apps/desktop/store/identity.json` dosyasındaki üç değeri yukarıdakilerle değiştirip `main`'e gönderin
(ya da değerleri Claude'a verin). Bundan sonra her sürümde Store paketi **GitHub sürüm sayfasına da
eklenir**: `Markly-<sürüm>-MicrosoftStore.appx`.

> Bu dosya kurulum için değildir; çift tıklayınca açılmaz. Store onu kendi sertifikasıyla imzalar.
> Arkadaşlarınız GitHub'dan yine `.exe`'yi indirir.

Kimlik girilmeden önce de paket her sürümde test amaçlı derlenir: GitHub → **Actions** → son
**Release** çalışması → **Artifacts** → `microsoft-store-package`.

## 4. İlk gönderim

Partner Center → Markly → **Start submission**.

**Pricing and availability**

- Markets: tüm pazarlar · Visibility: Public · Pricing: **Free**

**Properties**

- Category: **Productivity**
- Privacy policy URL: `https://github.com/omerturantr/markly/blob/main/PRIVACY.md`
- Website: `https://github.com/omerturantr/markly`
- Support contact: `https://github.com/omerturantr/markly/issues`
- "This product accesses, collects or transmits personal information": **No**

**Age ratings** (IARC anketi)

- Uygulama türü: Utility / productivity. Şiddet, kumar, kullanıcılar arası iletişim, konum paylaşımı,
  satın alma: hepsi **No**. Beklenen sonuç: **3+ / Everyone**.

**Packages**

- GitHub sürüm sayfasındaki `Markly-<sürüm>-MicrosoftStore.appx` dosyasını sürükleyip bırakın.
- Cihaz ailesi: **Windows 10/11 Desktop**.

**Store listings** → **English (United States)** ve **Turkish** ekleyin

- Metinleri `docs/store/listing.md` dosyasından kopyalayın.
- Ekran görüntülerini `apps/desktop/store/screenshots/` klasöründen sırayla (1–4) yükleyin ve
  açıklamalarını aynı dosyadan alın.
- Logo: `apps/desktop/resources/icon.png` (1024×1024) "Store logos" alanına yüklenebilir.

**Submission options → Restricted capabilities**
Paket `runFullTrust` yeteneğini kullanır (tüm Electron uygulamaları gibi). Gerekçe alanına:

> Markly is a desktop (Win32/Electron) app packaged with MSIX. runFullTrust is required to show
> transparent always-on-top drawing layers on every monitor and to register the user's global
> keyboard shortcuts. The app does not collect or transmit personal data.

**Submit to the Store** → Sertifikasyon genelde 1–3 iş günü sürer. Sonuç e-postayla gelir.

## 5. Güncellemeler

1. Yeni sürüm GitHub'da yayınlanınca (`release` dalı / `v*` etiketi) yeni `.appx` sürüm sayfasına eklenir.
2. Partner Center → Markly → **Update** (yeni gönderim) → **Packages**: eski paketi kaldırıp yenisini
   yükleyin → "What's new" alanına `docs/releases/v<sürüm>.md` içeriğinden kısa bir özet yazın →
   **Submit**.
3. Store sürüm numaraları sadece rakamdan oluşur (`0.2.0` → `0.2.0.0`) ve her gönderimde artmalıdır.
   Bu yüzden `-alpha` gibi ekler Store sürümlerinde kullanılmaz.

## Sık karşılaşılan sorunlar

| Hata                                 | Çözüm                                                                     |
| ------------------------------------ | ------------------------------------------------------------------------- |
| "The package identity doesn't match" | `store/identity.json` değerleri Product identity ile birebir aynı olmalı. |
| "Version must be higher"             | `apps/desktop/package.json` sürümünü artırıp yeni sürüm çıkarın.          |
| runFullTrust reddi                   | Gerekçe metnini (yukarıda) eksiksiz girin.                                |
