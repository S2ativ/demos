#!/usr/bin/env python3
"""Подготовка фото для сайта: base/.venv/bin/python base/tools/photo.py <папка в sites> [имя фото ...]

Читает sites/<имя>/photos.json, пишет готовые webp и список размеров в sites/<имя>/img/.
Исходники: "pexels:123" (скачивается и кэшируется) или путь от корня репозитория.

Виды обработки (mode):
  photo  хороший снимок: кадрирование, размеры.
  shelf  слабый снимок (сторис, вешалка). Исходный фон остается. "obj": [x0,y0,x1,y1] - рамка вещи в долях кадра:
         по ней все вещи получаются одного размера и на одной высоте. Свет выравнивается слегка, цвет не меняется.
  lift   вещь на ровном фоне. Только если она целиком в кадре и вырезалась чисто: сверить с исходником глазами.
"cut": true (photo, shelf) добавляет слой с фигурой из того же кадра, чтобы между ней и фоном встал текст.
Форму и цвет это не меняет: слой лежит ровно поверх своего же снимка.

Точки keep/drop (доли кадра 0..1) подсказывают, что относится к вещи, а что нет: стойка, вешалка.
"""
import hashlib, json, os, subprocess, sys, threading
from concurrent.futures import ThreadPoolExecutor
import cv2
import numpy as np
from PIL import Image, ImageFilter, ImageOps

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


def source(src):
    if src.startswith('pexels:'):
        i = src[7:]
        p = fetch(f'https://images.pexels.com/photos/{i}/pexels-photo-{i}.jpeg?auto=compress&cs=tinysrgb&w=2200',
                  os.path.join(CACHE, 'src', f'pexels-{i}.jpg'))
    else:
        p = os.path.join(ROOT, src)
    return ImageOps.exif_transpose(Image.open(p)).convert('RGB'), p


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


def warm(conf, only):
    """Сначала все маски одной моделью, потом другой: модель не перезагружается на каждом фото."""
    todo = [{**conf.get('defaults', {}), **p} for n, p in conf['photos'].items() if not only or n in only]
    todo = [(p, *source(p['src'])) for p in todo if p.get('cut') or p.get('mode') == 'lift']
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

    def one(name, p):
        if only and name not in only:
            return
        p = {**base, **p}
        for f in os.listdir(out):  # старые размеры этого же фото
            if f.startswith(name + '-') and f[len(name) + 1:].replace('cut-', '').split('.')[0].isdigit():
                os.remove(os.path.join(out, f))
        im, path = source(p['src'])
        b = box(im, p); q = p.get('quality', 74); widths = p.get('widths', [480, 900, 1500])
        mode = p.get('mode', 'photo')
        if mode != 'lift':
            raw = im
            if mode == 'shelf':
                im = light(im, p)
            up = 1000 / (b[2] - b[0]) if mode == 'shelf' and b[2] - b[0] < 1000 else 0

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
        man = {**json.load(open(mf)), **{k: v for k, v in man.items() if not only or k in only}}
    man = {k: man[k] for k in conf['photos'] if k in man}
    json.dump(man, open(mf, 'w'), ensure_ascii=False, indent=0)


if __name__ == '__main__':
    main()
