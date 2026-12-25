# Ceyo 3D test

Resimden 3D model (GLB) yapma deneme reposu. İki ayrı yol var.

## 1) Site (`index.html`)

Resim seç, 3D yap, GLB indir. Model, Microsoft'un Hugging Face'teki
[TRELLIS.2 sayfasında](https://huggingface.co/spaces/microsoft/TRELLIS.2) üretilir (yerel değildir).
Kendi ücretsiz Hugging Face anahtarın gerekir. **Anahtarını bu repoya asla yazma.**

Siteyi yayınlamak için: Settings > Pages > Branch: `main`, klasör: `/ (root)` > Save.
Ücretsiz GitHub hesabında bunun için reponun herkese açık olması gerekir.

## 2) trellis.cpp testi (GitHub Actions)

1. `resim` klasörüne PNG veya JPG yükle (Add file > Upload files).
2. Actions > **trellis.cpp testi** > Run workflow.
3. Bitince sayfanın altındaki **sonuc** dosyasını indir, içinde `model.glb` var.

Resim adını boş bırakırsan en son yüklenen kullanılır.

**Dikkat:** Bu, programı denemek içindir. GitHub, Actions'ın sürekli model üreten bir servis gibi
kullanılmasına izin vermiyor; siteye bağlama ve art arda çalıştırma.
Repo herkese açıksa yüklediğin resimleri herkes görebilir.

## Lisans

`trellis.cpp` klasörü [pwilkin/trellis.cpp](https://github.com/pwilkin/trellis.cpp) projesinin kopyasıdır (MIT).
