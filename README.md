# Ceyo 3D atölye

Resimden 3D model (GLB) yapan site: https://ceyo0134.github.io/ceyo-3d-test/

- **Anahtar, üyelik ve sunucu yok.** Yapay zekâ modeli bu repoda, `model` klasöründe durur.
- Model telefona bir kez iner (yaklaşık 560 MB), sonra 3D'yi telefonun kendisi yapar.
- Seçtiğin resim ve çıkan model cihazından çıkmaz.
- GitHub Pages'in aylık yaklaşık 100 GB veri sınırı var. Bu, ayda kabaca 180 kişinin ilk indirmesi demek.

| Dosya | Ne işe yarar |
|---|---|
| `index.html` | Sayfa |
| `isci.js` | Arka planı siler, modeli çalıştırır, GLB üretir |
| `sw.js` | Telefonun bütün çekirdeklerinin kullanılmasını sağlar |
| `model/` | TripoSR (küçültülmüş, 11 parça) ve arka plan silme modeli |
| `trellis.cpp/` | Ayrı deneme: ekran kartlı bilgisayarlar için TRELLIS.2 programı |

Bu repo herkese açık. `resim` klasörüne özel resim koyma.

## Lisanslar

- TripoSR: MIT (Stability AI, Tripo AI). ONNX sürümü: [cgb/triposr-onnx-webgpu](https://huggingface.co/cgb/triposr-onnx-webgpu), MIT. İçindeki DINO kodlayıcı Apache-2.0.
- silueta: [rembg](https://github.com/danielgatis/rembg) projesinden, U²-Net tabanlı.
- onnxruntime-web: MIT. model-viewer: Apache-2.0. trellis.cpp: MIT.
