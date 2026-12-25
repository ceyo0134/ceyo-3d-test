"""Resimden renkli 3D (GLB). GitHub Actions'ta calisir. Model: TripoSR (MIT) + silueta.
Sunucuda: resim ve sifreleme anahtari olay dosyasindan okunur (kayitlara yazilmaz).
Elle deneme: python uretici/uret.py resim.png cikti.glb"""
import base64, io, json, os, sys, time
from pathlib import Path
import numpy as np
import onnxruntime as ort
from PIL import Image, ImageOps
from scipy import ndimage, sparse
from skimage.measure import marching_cubes

M = Path(__file__).resolve().parent.parent / "model"
R, ESIK = 0.87, float(np.log(25))


class Hata(Exception):
    pass


def oturum(yol):
    return ort.InferenceSession(yol, providers=["CPUExecutionProvider"])


def triplane_modeli():
    """Parcalara bolunmus agirliklari birlestirip modeli acar."""
    import tempfile
    liste = json.loads((M / "liste.json").read_text())
    d = Path(tempfile.mkdtemp())
    (d / "triplane_q8.onnx").write_bytes((M / "triplane_q8.onnx").read_bytes())
    with open(d / "triplane_q8.onnx.data", "wb") as f:
        for ad, boy in liste["parcalar"]:
            b = (M / ad).read_bytes()
            assert len(b) == boy, f"eksik parca: {ad}"
            f.write(b)
    return oturum(str(d / "triplane_q8.onnx"))


def hazirla(img):
    """Arka plani sil, esyayi karenin 0.85'ine oturt, gri zemine koy."""
    img = ImageOps.exif_transpose(img).convert("RGBA")
    img.thumbnail((1024, 1024))
    a = np.asarray(img)[..., 3]
    if (a < 128).mean() <= 0.02:  # saydam degil: arka plani model silsin
        s = oturum(str(M / "silueta.onnx"))
        p = np.asarray(img.convert("RGB").resize((320, 320), Image.LANCZOS), np.float32)
        p = p / max(p.max(), 1)
        x = ((p - [0.485, 0.456, 0.406]) / [0.229, 0.224, 0.225]).transpose(2, 0, 1)[None]
        m = s.run(None, {s.get_inputs()[0].name: x.astype(np.float32)})[0][0, 0]
        m = (m - m.min()) / (m.max() - m.min() or 1)
        img.putalpha(Image.fromarray((m * 255).astype(np.uint8)).resize(img.size, Image.LANCZOS))
    a = np.asarray(img)[..., 3]
    ys, xs = np.nonzero(a > 127)
    if len(xs) == 0 or np.ptp(xs) < 4 or np.ptp(ys) < 4:
        raise Hata("Resimde belirgin bir eşya bulamadım. Arka planı sade başka bir resim dene.")
    kes = img.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
    o = 512 * 0.85 / max(kes.size)
    kes = kes.resize((max(1, round(kes.width * o)), max(1, round(kes.height * o))), Image.LANCZOS)
    kare = Image.new("RGBA", (512, 512))
    kare.paste(kes, ((512 - kes.width) // 2, (512 - kes.height) // 2))
    q = np.asarray(kare, np.float32) / 255
    rgb = q[..., :3] * q[..., 3:] + (1 - q[..., 3:]) * 0.5
    return rgb.transpose(2, 0, 1)[None].astype(np.float32)


def ornekle(T, P):
    """Uc duzlemden 120 ozellik (iki yonlu dogrusal, kenar disi sifir)."""
    F = np.zeros((len(P), 120), np.float32)
    for pl, (i, j) in enumerate(((0, 1), (0, 2), (1, 2))):
        fx = ((P[:, i] / R + 1) * 64 - 1) / 2
        fy = ((P[:, j] / R + 1) * 64 - 1) / 2
        ix, iy = np.floor(fx).astype(np.int32), np.floor(fy).astype(np.int32)
        ax, ay = fx - ix, fy - iy
        for dx, dy in ((0, 0), (1, 0), (0, 1), (1, 1)):
            x, y = ix + dx, iy + dy
            w = (ax if dx else 1 - ax) * (ay if dy else 1 - ay)
            w = np.where((x >= 0) & (y >= 0) & (x < 64) & (y < 64), w, 0).astype(np.float32)
            F[:, pl * 40:pl * 40 + 40] += T[pl][np.clip(y, 0, 63) * 64 + np.clip(x, 0, 63)] * w[:, None]
    return F


def sor(coz, T, P, ne):
    out = [coz.run([ne], {"features": ornekle(T, P[b:b + 65536])})[0] for b in range(0, len(P), 65536)]
    return np.concatenate(out)


def izgara(coz, T, N):
    """Once kaba izgara, sonra yalnizca yuzeye yakin noktalar ince olarak hesaplanir."""
    C = 64
    yer = lambda n: np.linspace(-R, R, n + 1, dtype=np.float32)
    kp = np.stack(np.meshgrid(*[yer(C)] * 3, indexing="ij"), -1).reshape(-1, 3)
    k = np.log(sor(coz, T, kp, "density")[:, 0] + 1e-9).reshape((C + 1,) * 3) - ESIK
    dolu = k > 0
    yakin = ndimage.binary_dilation(dolu) & ~ndimage.binary_erosion(dolu)
    yakin = ndimage.binary_dilation(yakin)
    ic = np.round(np.arange(N + 1) * C / N).astype(int)
    ind = np.ix_(ic, ic, ic)
    G = np.where(dolu[ind], 1.0, -1.0).astype(np.float32)
    sec = np.nonzero(yakin[ind])
    if len(sec[0]) == 0:
        raise Hata("Bu resimden şekil çıkmadı. Başka bir resim dene.")
    y = yer(N)
    P = np.stack([y[s] for s in sec], 1)
    G[sec] = np.log(sor(coz, T, P, "density")[:, 0] + 1e-9) - ESIK
    for eksen in range(3):  # dis kenari kapat
        for uc in (0, N):
            s = [slice(None)] * 3
            s[eksen] = uc
            G[tuple(s)] = np.minimum(G[tuple(s)], -1e-3)
    return G


def yuzey(G, N):
    if G.max() <= 0:
        raise Hata("Bu resimden şekil çıkmadı. Başka bir resim dene.")
    V, I, _, _ = marching_cubes(G, 0.0)
    V = (V / N * 2 * R - R).astype(np.float32)
    I = I.astype(np.int64)
    n = len(V)
    a = sparse.coo_matrix((np.ones(len(I) * 2), (np.r_[I[:, 0], I[:, 1]], np.r_[I[:, 1], I[:, 2]])), (n, n)).tocsr()
    _, etiket = sparse.csgraph.connected_components(a, directed=False)
    say = np.bincount(etiket)
    tut = say[etiket] >= say.max() * 0.03  # havada kalan kirintilari at
    yeni = np.cumsum(tut) - 1
    V, I = V[tut], yeni[I[tut[I[:, 0]]]]
    # hafif puruz giderme (Taubin)
    k = np.r_[I[:, 0], I[:, 1], I[:, 2]]
    h = np.r_[I[:, 1], I[:, 2], I[:, 0]]
    A = sparse.coo_matrix((np.ones(len(k) * 2, np.float32), (np.r_[k, h], np.r_[h, k])), (len(V),) * 2).tocsr()
    A.data[:] = 1
    derece = np.maximum(np.asarray(A.sum(1)), 1)
    for l in (0.5, -0.53) * 3:
        V = (V + l * ((A @ V) / derece - V)).astype(np.float32)
    # yuz yonu disari baksin
    a_, b_, c_ = V[I[:, 0]], V[I[:, 1]], V[I[:, 2]]
    if np.einsum("ij,ij->", a_.astype(np.float64), np.cross(b_, c_).astype(np.float64)) < 0:
        I = I[:, ::-1]
    return V, I.astype(np.uint32)


def glb(P, I, renk):
    V = np.ascontiguousarray(P[:, [1, 2, 0]], np.float32)  # z yukari -> y yukari
    yn = np.cross(V[I[:, 1]] - V[I[:, 0]], V[I[:, 2]] - V[I[:, 0]])
    Nr = np.zeros_like(V)
    for j in range(3):
        np.add.at(Nr, I[:, j], yn)
    boy = np.linalg.norm(Nr, axis=1, keepdims=True)
    Nr = np.where(boy > 0, Nr / np.maximum(boy, 1e-20), [0, 1, 0]).astype(np.float32)
    s = np.clip(renk, 0, 1)
    lin = np.where(s <= 0.04045, s / 12.92, ((s + 0.055) / 1.055) ** 2.4)
    C = np.full((len(V), 4), 65535, np.uint16)
    C[:, :3] = np.round(lin * 65535)
    parcalar = [V.tobytes(), Nr.tobytes(), C.tobytes(), np.ascontiguousarray(I, np.uint32).tobytes()]
    o, bv = 0, []
    for i, b in enumerate(parcalar):
        bv.append({"buffer": 0, "byteOffset": o, "byteLength": len(b), "target": 34962 if i < 3 else 34963})
        o += len(b)
    j = {"asset": {"version": "2.0", "generator": "Ceyo 3D atolye (TripoSR)"}, "scene": 0,
         "scenes": [{"nodes": [0]}], "nodes": [{"mesh": 0, "name": "model"}],
         "materials": [{"pbrMetallicRoughness": {"metallicFactor": 0, "roughnessFactor": 0.8}}],
         "meshes": [{"primitives": [{"attributes": {"POSITION": 0, "NORMAL": 1, "COLOR_0": 2}, "indices": 3, "material": 0}]}],
         "buffers": [{"byteLength": o}], "bufferViews": bv,
         "accessors": [
             {"bufferView": 0, "componentType": 5126, "count": len(V), "type": "VEC3", "min": V.min(0).tolist(), "max": V.max(0).tolist()},
             {"bufferView": 1, "componentType": 5126, "count": len(V), "type": "VEC3"},
             {"bufferView": 2, "componentType": 5123, "normalized": True, "count": len(V), "type": "VEC4"},
             {"bufferView": 3, "componentType": 5125, "count": I.size, "type": "SCALAR"}]}
    js = json.dumps(j).encode()
    js += b" " * (-len(js) % 4)
    u = lambda *x: np.array(x, "<u4").tobytes()
    return b"".join([u(0x46546C67, 2, 28 + len(js) + o, len(js), 0x4E4F534A), js, u(o, 0x004E4942), *parcalar])


def uret(img, N):
    t = time.time()
    girdi = hazirla(img)
    m = triplane_modeli()
    T = m.run(None, {"image": girdi})[0][0]  # [3,40,64,64]
    del m
    T = [np.ascontiguousarray(T[p].reshape(40, -1).T) for p in range(3)]
    print(f"triplane hazir {time.time() - t:.0f} sn", flush=True)
    coz = oturum(str(M / "decoder.onnx"))
    V, I = yuzey(izgara(coz, T, N), N)
    b = glb(V, I, sor(coz, T, V, "color"))
    print(f"bitti: {len(I)} ucgen, {len(b) / 1e6:.1f} MB, {time.time() - t:.0f} sn", flush=True)
    return b


def sunucu():
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    g = json.loads(Path(os.environ["GITHUB_EVENT_PATH"]).read_text())["inputs"]
    kimlik = g["is"]
    if not (kimlik.isalnum() and len(kimlik) <= 40):
        sys.exit("gecersiz is numarasi")
    anahtar = AESGCM(base64.b64decode(g["anahtar"]))
    try:
        ham = base64.b64decode(g["resim"])
        sonuc = uret(Image.open(io.BytesIO(ham)), 256 if g.get("kalite") == "detayli" else 160)
    except Hata as e:
        sonuc = str(e).encode()
    except Exception as e:
        print("hata:", type(e).__name__, e)
        sonuc = f"Sunucuda hata oldu: {type(e).__name__}".encode()
    iv = os.urandom(12)
    Path("cikti").mkdir(exist_ok=True)
    Path("cikti", f"{kimlik}.bin").write_bytes(iv + anahtar.encrypt(iv, sonuc, None))


if __name__ == "__main__":
    if len(sys.argv) == 3:
        Path(sys.argv[2]).write_bytes(uret(Image.open(sys.argv[1]), 160))
    else:
        sunucu()
