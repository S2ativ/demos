#!/usr/bin/env python3
"""Подготовка фото для сайта: base/.venv/bin/python base/tools/photo.py <папка в sites> [имя фото ...]

Читает sites/<имя>/photos.json, пишет готовые webp и список размеров в sites/<имя>/img/.
Исходники: "pexels:123" (скачивается и кэшируется) или путь от корня репозитория.

Виды обработки (mode):
  photo  хороший снимок: кадрирование, размеры.
  shelf  слабый снимок (сторис, вешалка). Исходный фон остается. "obj": [x0,y0,x1,y1] - рамка вещи в долях кадра:
         по ней все вещи получаются одного размера и на одной высоте. Свет и цвет остаются как на снимке.
  hero   кадры первого экрана без ручной работы: достаточно {"mode": "hero", "src": ...}. Скрипт сам находит вещь,
         кадрирует ее для компьютера (<имя>-d), телефона (<имя>-m) и миниатюры (<имя>-t), продлевает фон и пишет карты.
         "dim": 0.3 для слабых снимков: фон уходит в тень. Компьютер, телефон и миниатюра всегда из одного снимка. "at": где вещь по ширине (0..1).
         "wall": [[x0,y0,x1,y1]] убирает предмет перед ровной стеной. "phone": 0.7 - вещь мельче в кадре телефона. "low": 0.85 - на телефоне показать низ кадра (вазу). "center": 0.5 - какая точка снимка стоит в середине экрана split, если у вещи мало фона с одной стороны.
         "feather": 0.05 - узкий переход от снимка к продленному фону, если у края стоит важное.
         "square": 0.8 для первого экрана split: вещь не шире 0.8 высоты кадра, иначе квадратное фото на компьютере ее обрежет.
  scene  то же, но кадр задан руками. Рядом с фото пишет карту <имя>-map.webp:
         R: 0 фон, половина - лицо, волосы и кожа (свет на них не попадает), полная - сама вещь. G глубина, B складки. По ней сцена двигает свет, снег и планы. Цвет вещи не меняется.
         "crop" кадр, "pad": [слева, справа] продлить фон ("fill": edge ровная стена, soft расфокус, mist светлая дымка, mirror лес, dark темнота),
         "clean": [[x0,y0,x1,y1]] убрать мелочь с ровного фона (работает и для photo), "dim": 0.3 увести слабый фон в тень.
  lift   вещь на ровном фоне. Только если она целиком в кадре и вырезалась чисто: сверить с исходником глазами.
"unbrand": [[x0,y0,x1,y1,"dark"]] убирает надписи внутри рамок: чужое название на ленте, бирке, визитке. dark - буквы темные, light - светлые, шестым числом толщина крупных букв. Сама вещь не меняется.
back - предмет на фоне за вещью: строки берут цвет у чистого места рядом, шестым словом с какой стороны (l, r, lr). Вещь перед ним не трогается.
"sign": [[x, y, ширина, наклон]] пишет имя магазина на бирке, с которой стерли чужое.
"cut": true (photo, shelf) добавляет слой с фигурой из того же кадра, чтобы между ней и фоном встал текст.
Форму и цвет это не меняет: слой лежит ровно поверх своего же снимка.

Точки keep/drop (доли кадра 0..1) подсказывают, что относится к вещи, а что нет: стойка, вешалка.
"""
import hashlib, io, json, os, re, subprocess, sys, threading
from concurrent.futures import ThreadPoolExecutor
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
CACHE = os.path.join(ROOT, 'base', '.cache')
MODELS = os.path.expanduser('~/.cache/demo-base')
HF = 'https://huggingface.co/onnx-community/'
FILES = {
    'birefnet_lite.onnx': HF + 'BiRefNet_lite-ONNX/resolve/main/onnx/model.onnx',
    **{f'sam2/{f}.{e}': HF + f'sam2.1-hiera-small-ONNX/resolve/main/onnx/{f}.{e}'
       for f in ('vision_encoder', 'prompt_encoder_mask_decoder') for e in ('onnx', 'onnx_data')},
}
MEAN, STD = np.array([.485, .456, .406]), np.array([.229, .224, .225])
_s, LOCK = {}, threading.Lock()


def fetch(url, path):
    if not os.path.exists(path):
        os.makedirs(os.path.dirname(path), exist_ok=True)
        subprocess.run(['curl', '-sfL', '--retry', '3', '-o', path + '.part', url], check=True)
        os.replace(path + '.part', path)
    return path


def session(name):
    if name not in _s:
        import onnxruntime as ort
        for f, u in FILES.items():
            if f.startswith(name.split('.')[0]) or f == name:
                fetch(u, os.path.join(MODELS, f))
        [_s.pop(k) for k in list(_s) if k[:4] != name[:4]]  # в памяти только одна модель: вместе они не помещаются
        o = ort.SessionOptions(); o.enable_cpu_mem_arena = False; o.enable_mem_pattern = False
        _s[name] = ort.InferenceSession(os.path.join(MODELS, name), o, providers=['CPUExecutionProvider'])
    return _s[name]


def source(src, width=2200):
    if src.startswith('pexels:'):
        i = src[7:]
        p = fetch(f'https://images.pexels.com/photos/{i}/pexels-photo-{i}.jpeg?auto=compress&cs=tinysrgb&w={width}',
                  os.path.join(CACHE, 'src', f'pexels-{i}.jpg' if width == 2200 else f'pexels-{i}-{width}.jpg'))
    else:
        p = os.path.join(ROOT, src)
    return ImageOps.exif_transpose(Image.open(p)).convert('RGB'), p


def unbrand(im, boxes, path=None):
    """Чужие надписи внутри рамок: тонкие штрихи букв заливает цветом ленты или бумаги под ними. Края ленты остаются на месте."""
    a = np.asarray(im).copy(); W, H = im.size; own = None
    for x0, y0, x1, y1, tone, *k in boxes:  # последнее число - толщина штриха в тысячных долях ширины, для крупных букв
        s = np.s_[round(y0 * H):round(y1 * H), round(x0 * W):round(x1 * W)]; z = a[s]
        if tone == 'back':  # каждая строка фона берет цвет у чистого места слева и справа от рамки. Вещь и человек остаются нетронутыми
            own = own if own is not None else np.asarray(matte(im, path).resize(im.size)); side = k[0] if k else 'lr'; e = max(6, W // 110); l, r = s[1].start, s[1].stop
            row = lambda x: cv2.GaussianBlur(np.median(a[s[0], max(0, x):x + e].astype(np.float32), axis=1)[:, None], (1, 5), 1)
            A, B = row(l - e) if 'l' in side else None, row(r) if 'r' in side else None; A = B if A is None else A; B = A if B is None else B; t = np.linspace(0, 1, r - l)[None, :, None]
            m = np.zeros(z.shape[:2], np.float32); m[5:-5, 0 if l == 0 else 4:-4] = 1; m = cv2.GaussianBlur(m, (0, 0), 3)[..., None] * (1 - cv2.dilate(own[s], np.ones((3, 3)))[..., None] / 255.)
            a[s] = np.clip(z * (1 - m) + (A * (1 - t) + B * t + np.random.default_rng(3).normal(0, 2, z.shape[:2] + (1,))) * m, 0, 255).astype('uint8'); continue
        n = max(7, round((k[0] if k else 6) * W / 1000)) | 1
        o = cv2.morphologyEx(z, cv2.MORPH_CLOSE if tone == 'dark' else cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n)))
        m = (np.abs(o.astype(int) - z).max(axis=2) > 10).astype(np.float32); m = cv2.GaussianBlur(cv2.dilate(m, np.ones((3, 3))), (0, 0), 1.2)[..., None]
        a[s] = (z * (1 - m) + cv2.GaussianBlur(o, (0, 0), n / 5) * m).astype('uint8')
    return Image.fromarray(a)


def sign(im, p):
    """Имя магазина на пустой бирке: "sign": [[x, y центра, ширина, наклон в градусах]]. Берет шрифт заголовков сайта."""
    for x, y, w, turn in p.get('sign', []):
        from fontTools.ttLib import TTFont
        name = re.search(r"title: '([^']+?) - ", open(os.path.join(ROOT, 'sites', sys.argv[1], 'site.js')).read())[1]
        f = TTFont(os.path.join(ROOT, 'sites', sys.argv[1], 'fonts', 'display.woff2')); f.flavor = None; t = io.BytesIO(); f.save(t); t.seek(0)
        font = ImageFont.truetype(t, 200); b = font.getbbox(name); pic = Image.new('L', (b[2] - b[0] + 40, b[3] - b[1] + 40), 0); ImageDraw.Draw(pic).text((20 - b[0], 20 - b[1]), name, 255, font)
        w = round(w * im.width); pic = pic.resize((w, round(w * pic.height / pic.width)), Image.LANCZOS).rotate(turn, expand=True, resample=Image.BICUBIC).filter(ImageFilter.GaussianBlur(im.width / 2200)).point(lambda v: v * .8)
        im = im.copy(); im.paste((38, 46, 44), (round(x * im.width - pic.width / 2), round(y * im.height - pic.height / 2)), pic)
    return im


def tensor(im):
    a = np.asarray(im.resize((1024, 1024), Image.BILINEAR), dtype=np.float32) / 255
    return ((a - MEAN) / STD).transpose(2, 0, 1)[None].astype(np.float32)


def cached(path, key, make):
    h = hashlib.sha1((open(path, 'rb').read(200000).hex()[:4000] + str(os.path.getsize(path)) + key).encode()).hexdigest()[:16]
    f = os.path.join(CACHE, 'mask', h + '.png')
    if not os.path.exists(f):
        os.makedirs(os.path.dirname(f), exist_ok=True)
        with LOCK:  # нейросеть и так занимает все ядра
            make().save(f)
    return Image.open(f).convert('L')


def matte(im, path):
    """Главный объект целиком, с мягким краем (волосы, мех)."""
    def make():
        s = session('birefnet_lite.onnx')
        y = s.run(None, {s.get_inputs()[0].name: tensor(im)})[-1][0, 0]
        if y.min() < 0 or y.max() > 1:
            y = 1 / (1 + np.exp(-y))
        return Image.fromarray((y * 255).astype('uint8')).resize(im.size, Image.LANCZOS)
    return cached(path, 'matte', make)


def pick(im, path, keep, drop, grow):
    """Только указанная вещь: отделяет ее от стойки, вешалки, соседних вещей."""
    def make():
        f = session('sam2/vision_encoder.onnx').run(None, {'pixel_values': tensor(im)})
        pts = np.array([[[[x * 1024, y * 1024] for x, y in keep + drop]]], dtype=np.float32)
        lab = np.array([[[1] * len(keep) + [0] * len(drop)]], dtype=np.int64)
        d = session('sam2/prompt_encoder_mask_decoder.onnx')
        iou, m, _ = d.run(None, {'input_points': pts, 'input_labels': lab,
                                 'input_boxes': np.zeros((1, 0, 4), dtype=np.float32),
                                 **{f'image_embeddings.{i}': f[i] for i in range(3)}})
        m = m[0, 0, int(iou[0, 0].argmax())]
        m = cv2.resize(m, im.size, interpolation=cv2.INTER_CUBIC)
        return Image.fromarray(((1 / (1 + np.exp(-m * 1.5))) * 255).astype('uint8'))
    m = np.asarray(cached(path, 'pick' + json.dumps([keep, drop]), make))
    if grow:
        m = cv2.dilate(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (grow * 2 + 1,) * 2))
    return cv2.GaussianBlur(m, (0, 0), 1.2)


def skin(im, path, a):
    """Лицо, волосы, руки: на них живой свет не попадает. MediaPipe, лицензия Apache 2.0."""
    ys, xs = np.where(a > .5)
    if not len(xs):
        return np.zeros(a.shape, np.float32)
    x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()

    def make():
        from ai_edge_litert.interpreter import Interpreter
        net = Interpreter(fetch('https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite',
                                os.path.join(MODELS, 'selfie_multiclass.tflite')))
        net.allocate_tensors(); i, o = net.get_input_details()[0]['index'], net.get_output_details()[0]['index']; rgb = np.asarray(im)

        def run(cx, cy, s):
            k = 256 / s; M = np.float32([[k, 0, 128 - cx * k], [0, k, 128 - cy * k]])
            c = cv2.warpAffine(rgb, M, (256, 256), flags=cv2.INTER_AREA, borderMode=cv2.BORDER_REPLICATE)
            net.set_tensor(i, (c[None] / 255.).astype(np.float32)); net.invoke(); z = net.get_tensor(o)[0]
            e = np.exp(z - z.max(-1, keepdims=True)); e /= e.sum(-1, keepdims=True)
            return cv2.warpAffine(e[..., 1:4].sum(-1), M, im.size, flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP)
        w, h = x1 - x0, y1 - y0; near = min(w, h)
        m = np.maximum(run((x0 + x1) / 2, (y0 + y1) / 2, max(w, h) * 1.1), run((x0 + x1) / 2, y0 + near * .3, near))
        return Image.fromarray((m.clip(0, 1) * 255).astype('uint8'))
    m = np.asarray(cached(path, f'skin{x0}-{y0}-{x1}-{y1}', make)).astype(np.float32) / 255
    g = max(3, int(max(x1 - x0, y1 - y0) / 90))  # с запасом: край капюшона и воротник у лица тоже без света
    m = cv2.dilate((m > .3).astype('uint8'), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (g * 2 + 1,) * 2)).astype(np.float32)
    return cv2.GaussianBlur(m, (0, 0), g * .8)


def alpha_of(im, path, p):
    a = np.asarray(matte(im, path)).astype(np.float32) / 255 if p.get('mask', 'both') != 'pick' else 1
    if p.get('keep'):
        a = a * (pick(im, path, p['keep'], p.get('drop', []), p.get('grow', 3)).astype(np.float32) / 255)
        n, lab, st, _ = cv2.connectedComponentsWithStats((a > .5).astype('uint8'))  # убрать крошки
        if n > 1:
            big = st[1:, 4].max()
            ok = np.isin(lab, [i for i in range(1, n) if st[i, 4] > big * .04]).astype('uint8')
            a = a * cv2.GaussianBlur(cv2.dilate(ok, np.ones((9, 9), 'uint8')).astype(np.float32), (0, 0), 1.5)
    for poly in p.get('erase', []):  # ручная зачистка, если точки не справились
        k = np.zeros(a.shape, 'uint8')
        cv2.fillPoly(k, [np.array([[x * im.width, y * im.height] for x, y in poly], 'int32')], 255)
        a = a * (1 - cv2.GaussianBlur(k, (0, 0), 1).astype(np.float32) / 255)
    return np.clip(a, 0, 1)


def clean_edge(rgb, a):
    """Убирает цвет старого фона с полупрозрачного края, чтобы не было каймы."""
    solid = (a > .96).astype('uint8')
    k = np.ones((3, 3), 'uint8')
    out, known = rgb.astype(np.float32).copy(), solid.astype(np.float32)
    acc = out * known[..., None]
    for _ in range(14):
        w = cv2.blur(known, (5, 5)); c = cv2.blur(acc, (5, 5))
        new = (known < .5) & (w > .01)
        acc[new] = c[new] / w[new][:, None]; known[new] = 1
    t = np.clip((.96 - a) / .5, 0, 1)[..., None]
    return np.clip(out * (1 - t) + np.where(known[..., None] > 0, acc, out) * t, 0, 255).astype('uint8')


def light(im, p):
    """Слегка выравнивает яркость: один множитель на весь кадр, оттенок и насыщенность не трогает."""
    x = np.asarray(im).astype(np.float32)
    mid = np.percentile(x.mean(axis=2), 60)
    k = float(np.clip(p.get('mid', 108) / max(mid, 1), .94, 1.14)) if p.get('gain') is None else p['gain']
    y = x * k
    y = np.where(y > 235, 235 + (y - 235) * .45, y)  # не выбивать светлое в белое
    return Image.fromarray(np.clip(y, 0, 255).astype('uint8'))


def eval_ratio(t):
    a, b = map(float, t.split(':')); return a / b


def box(im, p):
    """Кадр: crop [x0,y0,x1,y1] в долях или ratio + focus."""
    if 'crop' in p:
        x0, y0, x1, y1 = p['crop']
        return round(x0 * im.width), round(y0 * im.height), round(x1 * im.width), round(y1 * im.height)
    if 'obj' in p:  # вещь занимает fit ширины, верх вещи на высоте top
        x0, y0, x1, y1 = p['obj']; r = eval_ratio(p.get('ratio', '3:4'))
        w = max((x1 - x0) * im.width / p.get('fit', .94), (y1 - y0) * im.height * r / p.get('fith', .84)); w = min(w, im.width, im.height * r); h = w / r
        x = min(max((x0 + x1) / 2 * im.width - w / 2, 0), im.width - w); y = min(max(y0 * im.height - p.get('top', .09) * h, 0), im.height - h)
        return round(x), round(y), round(x + w), round(y + h)
    if 'ratio' not in p:
        return 0, 0, im.width, im.height
    r = eval_ratio(p['ratio']); z = p.get('zoom', 1)
    w = min(im.width, im.height * r) / z; h = w / r
    fx, fy = p.get('focus', [.5, .4])
    x = min(max(fx * im.width - w / 2, 0), im.width - w); y = min(max(fy * im.height - h / 2, 0), im.height - h)
    return round(x), round(y), round(x + w), round(y + h)


def save(im, out, name, widths, q):
    res = []
    for w in widths:
        if res and res[-1] >= im.width * .9:
            break
        w = min(w, im.width)
        im.resize((w, round(im.height * w / im.width)), Image.LANCZOS).save(
            os.path.join(out, f'{name}-{w}.webp'), quality=q, method=4, alpha_quality=88)
        res.append(w)
    return res


def lift(im, a, p):
    """Вещь отдельно от фона, увеличенная до рабочего размера."""
    rgb = clean_edge(np.asarray(im), a)
    ys, xs = np.where(a > .3)
    pad = 6
    x0, x1, y0, y1 = max(xs.min() - pad, 0), min(xs.max() + pad, im.width), max(ys.min() - pad, 0), min(ys.max() + pad, im.height)
    cut = np.dstack([rgb, (a * 255).astype('uint8')])[y0:y1, x0:x1]
    k = max(1, 1100 / max(cut.shape[:2]))
    size = (round(cut.shape[1] * k), round(cut.shape[0] * k))
    A = cv2.resize(cut[..., 3], size, interpolation=cv2.INTER_CUBIC)
    A = np.clip((A.astype(np.float32) - 110) * 2.1 + 110, 0, 255).astype('uint8') if k > 1.2 else A
    C = Image.fromarray(cut[..., :3])
    if k > 1.2:  # сначала убрать шум сжатия, потом увеличить и вернуть резкость
        C = Image.fromarray(cv2.bilateralFilter(np.asarray(C), 5, 14, 3))
    C = C.resize(size, Image.LANCZOS)
    if k > 1.2:
        C = C.filter(ImageFilter.UnsharpMask(2.2 * k / 2, 90, 2))
        g = np.random.default_rng(1).normal(0, 3.2, (size[1], size[0], 1))
        C = Image.fromarray(np.clip(np.asarray(C) + g, 0, 255).astype('uint8'))
    C.putalpha(Image.fromarray(A))
    if p.get('rotate'):
        C = C.rotate(p['rotate'], Image.BICUBIC, expand=True)
    return C


def stage(cut, p):
    """Ставит вещь на ровный фон: одинаковый масштаб и воздух у всех позиций, мягкая тень."""
    W, H = p.get('canvas', [1200, 1500])
    bg = Image.new('RGB', (W, H), p.get('bg', '#e9ebec'))
    fill = p.get('fill', .84)
    k = min(W * fill / cut.width, H * fill / cut.height)
    c = cut.resize((round(cut.width * k), round(cut.height * k)), Image.LANCZOS)
    x = round(W * p.get('at', [.5, .5])[0] - c.width / 2); y = round(H * p.get('at', [.5, .5])[1] - c.height / 2)
    sh = Image.new('L', (W, H), 0)
    sh.paste(c.getchannel('A').point(lambda v: v * .42), (x + 10, y + 26))
    sh = sh.filter(ImageFilter.GaussianBlur(26))
    dark = Image.blend(bg, Image.new('RGB', (W, H), '#0c1220'), .55)
    bg = Image.composite(dark, bg, sh)
    bg.paste(c, (x, y), c)
    return bg


def lift_down(a, boxes):
    """Убирает мелкий предмет перед стеной: внутри рамки стена продолжается сверху вниз своим же цветом, край стола под рамкой остается настоящим."""
    h, w = a.shape[:2]
    for x0, y0, x1, y1 in boxes:
        X0, X1, Y0, Y1 = int(x0 * w), min(w, int(x1 * w)), int(y0 * h), int(y1 * h); n = max(6, h // 160)
        line = cv2.GaussianBlur(a[Y0 - n:Y0, X0:X1].astype(np.float32).mean(axis=0)[None], (0, 0), sigmaX=max(4, w / 120), sigmaY=1)
        f = np.repeat(line, Y1 - Y0, axis=0) + np.random.default_rng(3).normal(0, 1.6, (Y1 - Y0, X1 - X0, 1)); e = max(4, w // 150); t = np.clip(np.arange(X1 - X0) / e, 0, 1)[None, :, None]
        a[Y0:Y1, X0:X1] = np.clip(a[Y0:Y1, X0:X1] * (1 - t) + f * t, 0, 255)
    return a


def smooth_fill(a, boxes):
    """Убирает мелочь с ровного фона (воздушный змей, логотип на зонте): закраска соседним цветом и зерно."""
    h, w = a.shape[:2]
    for x0, y0, x1, y1 in boxes:
        x0, x1, y0, y1 = int(x0 * w), int(x1 * w), int(y0 * h), int(y1 * h); g = max(24, (x1 - x0) // 3)
        X0, X1, Y0, Y1 = max(x0 - g, 0), min(x1 + g, w), max(y0 - g, 0), min(y1 + g, h)
        z = a[Y0:Y1, X0:X1]; m = np.zeros(z.shape[:2], 'uint8'); m[y0 - Y0:y1 - Y0, x0 - X0:x1 - X0] = 255
        k = max(1, max(z.shape[:2]) // 220); small = lambda t, i: cv2.resize(t, (z.shape[1] // k, z.shape[0] // k), interpolation=i)
        f = cv2.inpaint(small(z, cv2.INTER_AREA), small(m, cv2.INTER_NEAREST), 5, cv2.INPAINT_TELEA)
        f = cv2.GaussianBlur(cv2.resize(f, z.shape[1::-1], interpolation=cv2.INTER_CUBIC), (0, 0), k * 2).astype(np.float32)
        f += np.random.default_rng(1).normal(0, 2, z.shape[:2])[..., None]
        t = cv2.GaussianBlur(m, (0, 0), g / 6)[..., None] / 255.
        a[Y0:Y1, X0:X1] = np.clip(z * (1 - t) + f * t, 0, 255)
    return a


def extend(a, l, r, how, m=None, feather=.28):
    """Продлевает фон в стороны, чтобы человеку хватило воздуха на широком экране."""
    if how == 'mirror':
        return cv2.copyMakeBorder(a, 0, 0, l, r, cv2.BORDER_REFLECT_101)
    if how in ('soft', 'mist'):  # сложный фон: дальше от снимка он уходит в расфокус. Человека перед этим убираем, чтобы не отразился
        h, w = a.shape[:2]; k = 360 / w; s = (360, max(1, round(h * k)))
        hole = cv2.dilate(cv2.resize(m, s, interpolation=cv2.INTER_AREA), np.ones((15, 15), 'uint8')); hole = (hole > 20).astype('uint8') * 255
        b = cv2.GaussianBlur(cv2.inpaint(cv2.resize(a, s, interpolation=cv2.INTER_AREA), hole, 7, cv2.INPAINT_TELEA), (0, 0), 3)
        L, R = round(l * k) + 1, round(r * k) + 1; n = min(359, max(L, R)); b = cv2.copyMakeBorder(b, 0, 0, L, R, cv2.BORDER_REFLECT_101)
        # цвет каждой строки берем по медиане широкой части снимка: окна, кусты и столбы у края не размазываются пятнами под заголовком
        W2 = b.shape[1]; pr = lambda z: cv2.GaussianBlur(np.percentile(z.astype(np.float32), 68, axis=1)[:, None, :], (1, 0), sigmaX=1, sigmaY=20); q = 180
        pl, prr = pr(b[:, L:L + q]), pr(b[:, W2 - R - q:W2 - R])
        if how == 'mist': pl, prr = (z * .3 + np.percentile(z, 72, axis=0, keepdims=True) * .7 for z in (pl, prr))  # темный лес по краям тонет в светлой дымке
        mixx = np.clip((np.arange(W2) - L) / 360, 0, 1)[None, :, None]
        b2 = pl * (1 - mixx) + prr * mixx; b1 = b2 * .8 + cv2.GaussianBlur(b, (0, 0), 14) * .2
        up = lambda z: cv2.resize(z[:, 1:-1] if min(L, R) > 1 else z, (w + l + r, h), interpolation=cv2.INTER_CUBIC).astype(np.float32)
        x = np.arange(w + l + r, dtype=np.float32); far = np.maximum(l - x, x - l - w).clip(0) / max(l, r, 1); far = np.clip(far * 1.6, 0, 1)[None, :, None]
        o = up(b1) * (1 - far) + up(b2) * far + np.random.default_rng(4).normal(0, 1.6, (h, w + l + r, 1))
        e = w * feather; t = np.minimum(np.where(l, (x - l) / e, 1), np.where(r, (l + w - x) / e, 1)).clip(0, 1); t = (t * t * (3 - 2 * t))[None, :, None]
        base = np.zeros_like(o); base[:, l:l + w] = a; keep = np.zeros((h, w + l + r, 1), np.float32); keep[:, l:l + w, 0] = m / 255.
        t = np.maximum(t, keep); return np.clip(base * t + o * (1 - t), 0, 255).astype('uint8')
    if how == 'dark':
        return cv2.copyMakeBorder(a, 0, 0, l, r, cv2.BORDER_REPLICATE)
    n = max(8, a.shape[1] // 40); g = np.random.default_rng(2)
    def side(strip, w):
        if not w:
            return np.zeros((a.shape[0], 0) + a.shape[2:], a.dtype)
        line = cv2.GaussianBlur(strip.astype(np.float32).mean(axis=1, keepdims=True), (1, 31), 6)
        line = line.reshape(a.shape[0], 1, -1); o = np.repeat(line, w, axis=1) + g.normal(0, 2, (a.shape[0], w, 1))
        return np.clip(o, 0, 255).astype(a.dtype).reshape((a.shape[0], w) + a.shape[2:])
    L, R = side(a[:, :n], l), side(a[:, -n:], r)
    out = np.hstack([L, a, R]).astype(np.float32); s = n * 3
    for i in range(s):  # мягкий стык
        t = i / s
        if l: out[:, l + i] = out[:, l + i] * t + L[:, -1 - (i % min(n, L.shape[1]))] * (1 - t)
        if r: out[:, l + a.shape[1] - 1 - i] = out[:, l + a.shape[1] - 1 - i] * t + R[:, i % min(n, R.shape[1])] * (1 - t)
    return np.clip(out, 0, 255).astype('uint8')


def solid(m):
    """Бирка, пряжка, белая нашивка внутри вещи: маска их пропускает, и они серели бы вместе с фоном. Закрытые дырки меньше 8% вещи возвращаем вещи."""
    a = (m > 128).astype('uint8'); n, lab, st, _ = cv2.connectedComponentsWithStats(1 - a, connectivity=4); h, w = m.shape; add = np.zeros_like(a)
    for i in range(1, n):
        x, y, bw, bh, s = st[i]
        if x > 0 and y > 0 and x + bw < w and y + bh < h and s < a.sum() * .08: add[lab == i] = 255
    k = max(1, w // 400) * 2 + 1
    return np.maximum(m, cv2.GaussianBlur(cv2.dilate(add, np.ones((k, k), 'uint8')), (0, 0), 1.2))


def scene(im, path, p):
    """Кадр и карта глубины для живой сцены."""
    a = smooth_fill(lift_down(np.asarray(im).copy(), p.get('wall', [])), p.get('clean', []))
    al = alpha_of(im, path, p); m = (al * 255).astype('uint8')
    sk = np.zeros_like(m) if p.get('people') is False else (skin(im, path, al) * 255).astype('uint8')
    if p.get('mask', 'both') == 'none': m[:] = 0
    elif p.get('dim'): m = solid(m)
    x0, y0, x1, y1 = box(im, p); a, m, sk = a[y0:y1, x0:x1], m[y0:y1, x0:x1], sk[y0:y1, x0:x1]
    for q in p.get('nomask', []):  # соседние предметы, попавшие в маску
        h, w = m.shape; m[int(q[1] * h):int(q[3] * h), int(q[0] * w):int(q[2] * w)] = 0
    if a.shape[1] < 1000 and p.get('mode') == 'scene':
        k = 1000 / a.shape[1]; f = lambda z: cv2.resize(z, None, fx=k, fy=k, interpolation=cv2.INTER_CUBIC); a, m, sk = f(a), f(m), f(sk)
    if p.get('up'):
        u = round(p['up'] * a.shape[0]); T = lambda z: z.swapaxes(0, 1)
        a = np.ascontiguousarray(T(extend(np.ascontiguousarray(T(a)), u, 0, p.get('fill', 'edge'), np.ascontiguousarray(T(m))))); m, sk = (cv2.copyMakeBorder(z, u, 0, 0, 0, cv2.BORDER_CONSTANT) for z in (m, sk))
    W = a.shape[1]; l, r = (round(v * W) for v in p.get('pad', [0, 0]))
    if l or r:
        a = extend(a, l, r, p.get('fill', 'edge'), m, p.get('feather', .28)); m, sk = (cv2.copyMakeBorder(z, 0, 0, l, r, cv2.BORDER_CONSTANT) for z in (m, sk))
    h, w = m.shape
    soft = cv2.GaussianBlur(cv2.dilate(m, np.ones((3, 3), 'uint8'), iterations=max(1, w // 220)), (0, 0), w / 60) / 255.
    if p.get('dim'):  # слабый фон в тень: вещь остается своего цвета
        yy, xx = np.mgrid[0:h, 0:w]; edge = np.ones((h, w))
        if p.get('fill') == 'dark':
            if l: edge *= np.clip((xx - l) / (W * .4), 0, 1) ** 1.4
            if r: edge *= np.clip((l + W - xx) / (W * .3), 0, 1) ** 1.4
        c = np.array([int(p.get('shade', '#16120f')[i:i + 2], 16) for i in (1, 3, 5)], np.float32)
        near = np.clip(1.15 - np.abs(yy / h - .5) * .5, 0, 1); k = p['dim'] * near * edge
        t = np.maximum(m / 255., soft ** 3 * .5)[..., None]
        if p.get('fill') == 'dark':  # рукав, обрезанный краем снимка, уходит в тень, а не кончается ровной линией
            z = np.clip(np.minimum(xx - l, l + W - xx) / (W * .09), 0, 1); t = t * (z * z * (3 - 2 * z))[..., None]; m = (m * np.clip(z * 2, 0, 1)).astype('uint8')
        back = c * (1 - .7 * k[..., None]) + a * k[..., None]
        a = np.clip(a * t + back * (1 - t), 0, 255).astype('uint8')
    y = cv2.cvtColor(a, cv2.COLOR_RGB2GRAY).astype(np.float32); s = w / 700
    fold = np.clip(128 + (cv2.GaussianBlur(y, (0, 0), s) - cv2.GaussianBlur(y, (0, 0), s * 14)) * 1.6, 0, 255)
    deep = np.clip(soft * .75 + np.linspace(0, .25, h)[:, None], 0, 1) * 255
    k = 900 / w
    small = lambda z: cv2.resize(z.astype(np.float32), (900, round(h * k)), interpolation=cv2.INTER_AREA)
    return Image.fromarray(a), Image.fromarray(np.dstack([small(m * (1 - sk / 510.)), small(deep), small(fold)]).clip(0, 255).astype('uint8'))


def frames(im, path, p):
    """Кадры первого экрана из одного снимка: где вещь и сколько вокруг воздуха, решает скрипт."""
    if not p.get('keep'):  # вещь на стойке: точка в самой толстой части вещи отделяет ее от вешалки и соседей
        a0 = (np.asarray(matte(im, path)) > 128).astype('uint8')
        if p.get('dim') and a0.any():
            z = cv2.distanceTransform(a0, cv2.DIST_L2, 5); y, x = np.unravel_index(z.argmax(), z.shape); p = {**p, 'keep': [[round(x / im.width, 3), round(y / im.height, 3)]]}
    a = alpha_of(im, path, p); W, H = im.size; k, lab, st, _ = cv2.connectedComponentsWithStats((a > .5).astype('uint8'))
    if k > 2:  # птица или змей в стороне кадр не раздвигают
        a = a * (np.isin(lab, [i for i in range(k) if i == 0 or st[i, 4] > st[1:, 4].max() * .15]))
    ys, xs = np.where(a > .5)
    x0, x1, y0, y1 = (xs.min(), xs.max() + 1, ys.min(), ys.max() + 1) if len(xs) else (W * .2, W * .8, H * .1, H * .9)
    fw, fh = x1 - x0, y1 - y0; cut = y1 > H * .985; tall = fh > fw * 2
    rgb = np.asarray(im).astype(np.float32); n = max(8, W // 40)  # ровный ли фон у краев: стену продлеваем цветом, сложный фон уводим в расфокус
    line = [z.mean(axis=1).mean(axis=1) for z in (rgb[:, :n], rgb[:, -n:])]
    rough = max(np.mean(np.abs(v - cv2.GaussianBlur(v[:, None].astype(np.float32), (0, 0), H / 25)[:, 0]) > 4) for v in line)
    fill = p.get('fill') or ('dark' if p.get('dim') else 'edge' if rough < .12 else 'soft'); out = {}

    def crop(ratio, size, top, at):
        """size - доля высоты под вещь, top - воздух сверху, at - середина вещи по ширине. Возвращает crop и pad в долях."""
        h = min(H, max(fh / size, fw / (.86 * ratio) if ratio < 1 else fw / p.get('square', 9))); w = h * ratio
        up = max(0, top * h - y0) if not cut else max(0, h - H, top * h - (y0 - (H - h)))  # над головой нет места под шапку сайта: продлеваем фон вверх
        if cut and up:
            h = min(H - y0, H) / (1 - top); w = h * ratio; up = max(0, h - H)
        y = max(0, min(y0 - top * h, H - h)) if not cut else max(0, H - h); cx = (x0 + x1) / 2; x = cx - at * w
        if fill == 'dark': pass                                                        # в полутьме срез гаснет сам, вещь стоит там, где ей место
        elif x1 > W * .985: x = min(x, W - w) if w <= W or x0 > W * .015 else x          # вещь обрезана краем снимка: этот край кадра не продлеваем, иначе виден срез
        elif x0 < W * .015: x = max(x, 0)
        b = min(H, y + h - up)
        l, r = max(0, -x), max(0, x + w - W); c = [max(0, x) / W, y / H, min(W, x + w) / W, b / H]; cw = (c[2] - c[0]) * W
        return {'crop': c, 'pad': [l / cw, r / cw], 'up': up / (b - y), 'fill': fill}
    out['d'] = crop(1.72, p.get('big', 1.02 if tall and not cut else .86), .12, p.get('at', .62))
    out['m'] = crop(.74, p.get('phone', .82), .14, .5)
    out['t'] = {'crop': [max(0, ((x0 + x1) / 2 - fw * .52) / W), max(0, (y0 - fh * .03) / H), min(1, ((x0 + x1) / 2 + fw * .52) / W), min(1, (y0 + fw * 1.04) / H)]}
    return p, out


def warm(conf, only):
    """Сначала все маски одной моделью, потом другой: модель не перезагружается на каждом фото."""
    todo = [{**conf.get('defaults', {}), **p} for n, p in conf['photos'].items() if not only or n in only]
    todo = [(p, *source(p['src'], p.get('from', 2200))) for p in todo if p.get('cut') or p.get('mode') in ('lift', 'scene', 'hero')]
    for p, im, path in todo:
        if p.get('mask', 'both') != 'pick':
            matte(im, path)
    emb = [t for t in todo if t[0].get('keep')]
    for p, im, path in emb:
        pick(im, path, p['keep'], p.get('drop', []), 0)


def main():
    site = os.path.join(ROOT, 'sites', sys.argv[1]); only = set(sys.argv[2:])
    conf = json.load(open(os.path.join(site, 'photos.json'), encoding='utf8'))
    out = os.path.join(site, 'img'); os.makedirs(out, exist_ok=True)
    mf = os.path.join(out, 'photos.json')
    man = json.load(open(mf)) if os.path.exists(mf) else {}
    base = conf.get('defaults', {})

    warm(conf, only)

    def hero(name, p, im, path):
        q, fr = frames(im, path, p)
        if p['src'].startswith('pexels:') and 'from' not in p:  # вещь в кадре мелкая: берем исходник крупнее, чтобы хватило на большой экран
            c = fr['d']; w = (c['crop'][2] - c['crop'][0]) * im.width * (1 + sum(c['pad']))
            if w < 1700:
                p = {**p, 'from': round(min(4600, 2200 * 1900 / w))}; im, path = source(p['src'], p['from']); im = sign(unbrand(im, p.get('unbrand', []), path), p); q, fr = frames(im, path, p)
        for k, f in fr.items():
            conf2 = {**q, **f, 'mode': 'scene'}; n = f'{name}-{k}'
            if k == 't':
                x0, y0, x1, y1 = box(im, conf2); pic = light(im, q).crop((x0, y0, x1, y1)); e = {'w': pic.width, 'h': pic.height, 'sizes': save(pic, out, n, [200], 78)}
            else:
                pic, mp = scene(im, path, conf2)
                r = np.asarray(mp)[..., 0] > 60; yy, xx = np.where(r); at = [round(float((xx.min() + xx.max()) / 2 / r.shape[1]), 3), round(float((yy.min() + yy.max()) / 2 / r.shape[0]), 3)] if len(xx) else [.5, .5]
                if p.get('center'): c = f['crop']; l, r2 = f['pad']; at[0] = round((l + (p['center'] - c[0]) / (c[2] - c[0])) / (1 + l + r2), 3)
                if k == 'm' and p.get('low'): at[1] = p['low']
                e = {'w': pic.width, 'h': pic.height, 'sizes': save(pic, out, n, [1000, 1900] if k == 'd' else [800, 1300], p.get('quality', 72)), 'map': 1, 'at': at}
                mp.save(os.path.join(out, f'{n}-map.webp'), quality=82, method=4)
            c = pic.resize((1, 1), Image.BOX).getpixel((0, 0)); e['color'] = '#%02x%02x%02x' % c; man[n] = e; print(n, e, flush=True)

    def one(name, p):
        if only and name not in only:
            return
        p = {**base, **p}
        for f in os.listdir(out):  # старые размеры этого же фото
            if f.startswith(name + '-') and f[len(name) + 1:].replace('cut-', '').split('.')[0].isdigit():
                os.remove(os.path.join(out, f))
        im, path = source(p['src'], p.get('from', 2200))
        if p.get('unbrand'):
            im = sign(unbrand(im, p['unbrand'], path), p)
        if p.get('clean') and p.get('mode', 'photo') == 'photo':
            im = Image.fromarray(smooth_fill(np.asarray(im).copy(), p['clean']))
        if p.get('mode') == 'hero':
            return hero(name, p, im, path)
        b = box(im, p); q = p.get('quality', 74); widths = p.get('widths', [480, 900, 1500])
        mode = p.get('mode', 'photo')
        if mode == 'scene':
            pic, mp = scene(im, path, p)
            e = {'w': pic.width, 'h': pic.height, 'sizes': save(pic, out, name, p.get('widths', [900, 1900]), p.get('quality', 72)), 'map': 1}
            mp.save(os.path.join(out, f'{name}-map.webp'), quality=82, method=4)
        elif mode != 'lift':
            raw = im
            if mode == 'shelf' and p.get('light'):
                im = light(im, p)
            up = 0  # мелкий снимок не увеличиваем и не точим: показываем его в родном размере

            def frame(x):  # мелкий снимок увеличиваем сами: плавнее, чем браузер
                x = x.crop(b)
                return x.resize((1000, round(x.height * up)), Image.LANCZOS) if up else x
            pic = frame(im)
            if up:
                pic = pic.filter(ImageFilter.UnsharpMask(1.6, 55, 3))
            e = {'w': pic.width, 'h': pic.height, 'sizes': save(pic, out, name, widths, q)}
            if p.get('cut'):
                a = alpha_of(raw, path, p)
                c = Image.fromarray(clean_edge(np.asarray(im), a)); c.putalpha(Image.fromarray((a * 255).astype('uint8')))
                e['cut'] = save(frame(c), out, name + '-cut', widths, q)
        else:
            c = lift(im, alpha_of(im, path, p), p)
            pic = stage(c, p)
            e = {'w': pic.width, 'h': pic.height, 'sizes': save(pic, out, name, widths, q),
                 'cut': save(c, out, name + '-cut', widths, q), 'cw': c.width, 'ch': c.height}
        r, g, bl = pic.resize((1, 1), Image.BOX).getpixel((0, 0))
        e['color'] = f'#{r:02x}{g:02x}{bl:02x}'
        man[name] = e
        print(name, e, flush=True)

    with ThreadPoolExecutor(4) as pool:
        for r in [pool.submit(one, n, p) for n, p in conf['photos'].items()]:
            r.result()
    if os.path.exists(mf):  # рядом мог работать второй запуск
        man = {**json.load(open(mf)), **{k: v for k, v in man.items() if not only or k in only or k[:-2] in only}}
    ok = {n for k, p in conf['photos'].items() for n in ([f'{k}-{x}' for x in 'dmt'] if {**base, **p}.get('mode') == 'hero' else [k])}
    man = {k: v for k, v in man.items() if k in ok}
    json.dump(man, open(mf, 'w'), ensure_ascii=False, indent=0)
    good = {'photos.json'} | {f'{n}-{w}.webp' for n, e in man.items() for w in e['sizes'] + [f'cut-{x}' for x in e.get('cut', [])] + (['map'] if e.get('map') else [])}
    for f in set(os.listdir(out)) - good:  # от прошлых версий ничего не остается
        os.remove(os.path.join(out, f))


if __name__ == '__main__':
    main()
