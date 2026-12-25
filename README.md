# Ceyo 3D atölye

Resimden 3D model (GLB) yapan site: https://ceyo0134.github.io/ceyo-3d-test/

- Şifreyle girilir. Resmi seçersin, 3D'yi GitHub'ın sunucusu (Actions) repodaki modelle yapar.
- İlk açılışta bir kez kurulum ister: yalnızca bu repoya, yalnızca Actions izinli bir GitHub anahtarı. Anahtar şifrenle kilitlenip `kasa.json` dosyasına konur.
- `kasa.json` herkese görünür; güvenliği şifrenin uzunluğuna bağlıdır. Uzun ve başka yerde kullanmadığın bir şifre seç.
- Resim repoya kaydedilmez. Sonuç şifrelenip `sonuc` dalına konur; yalnızca isteği yapan tarayıcı açabilir. Her yeni iş eskisinin yerine geçer.

| Dosya | Ne işe yarar |
|---|---|
| `index.html`, `uygulama.js` | Site |
| `.github/workflows/uret.yml` | Sunucudaki iş |
| `uretici/uret.py` | Arka planı siler, modeli çalıştırır, renkli GLB üretir |
| `model/` | TripoSR (küçültülmüş, 11 parça) ve arka plan silme modeli |
| `trellis.cpp/` | Ayrı deneme: TRELLIS.2 programı |

Bu repo herkese açık. `resim` klasörüne özel resim koyma.

## Lisanslar

- TripoSR: MIT (Stability AI, Tripo AI). ONNX sürümü: [cgb/triposr-onnx-webgpu](https://huggingface.co/cgb/triposr-onnx-webgpu), MIT. İçindeki DINO kodlayıcı Apache-2.0.
- silueta: [rembg](https://github.com/danielgatis/rembg) projesinden, U²-Net tabanlı.
- ONNX Runtime: MIT. model-viewer: Apache-2.0. trellis.cpp: MIT.
