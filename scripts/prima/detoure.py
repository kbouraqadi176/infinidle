# Portraits PRIMA : recadrage et détourage (rembg, modèles isnet-anime et isnet-general-use).
# Entrées : .cache/prima/portraits/<id>.webp (originaux fournis) et les visages des planches listés dans crops.txt.
# Sortie : public/images/prima/<id>.webp. Réglages : scripts/prima/portraits.txt et crops.txt.
# Environnement à part (non versionné) : .cache/rembg-venv ; modèles : .cache/rembg-models.
# Usage : .cache/rembg-venv/Scripts/python -I scripts/prima/detoure.py
import os, json
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
os.environ['U2NET_HOME'] = os.path.join(ROOT, '.cache', 'rembg-models')
from PIL import Image, ImageChops, ImageEnhance, ImageFilter
from rembg import remove, new_session

src = os.path.join(ROOT, '.cache', 'prima', 'portraits')
crea = os.path.join(ROOT, '.cache', 'prima', 'crea')
out = os.path.join(ROOT, 'public', 'images', 'prima')

def lignes(nom):
    with open(os.path.join(ROOT, 'scripts', 'prima', nom), encoding='utf-8') as f:
        return [l.split() for l in f if l.strip() and not l.startswith('#')]

planches = {}
for pid, n, x, y, w in lignes('crops.txt'):
    index = json.load(open(os.path.join(crea, 'index.json'), encoding='utf-8'))
    x, y, w = int(x), int(y), int(w)
    planches[pid] = Image.open(os.path.join(crea, index[int(n)]['f'])).convert('RGB').crop((x, y, x + w, y + w))

sessions = {}
def masque(im, mode):
    union, nom = None, None
    for jeton in mode.split('+'):
        if jeton[0] in 'ga':  # changement de modèle en cours de liste
            nom, jeton = {'g': 'isnet-general-use', 'a': 'isnet-anime'}[jeton[0]], jeton[1:]
        gamma = float(jeton)
        s = sessions.setdefault(nom, new_session(nom))
        clair = im
        if gamma != 1:
            clair = im.point([int(255 * ((i / 255) ** gamma) + .5) for i in range(256)] * 3)
            clair = ImageEnhance.Contrast(clair).enhance(1.2 + max(0, .55 - gamma) * 1.5)
        m = remove(clair.resize((1024, 1024), Image.LANCZOS), session=s, only_mask=True).resize(im.size, Image.LANCZOS)
        union = m if union is None else ImageChops.lighter(union, m)
    return union

for r in lignes('portraits.txt'):
    pid, x, y, w, mode = r[0], int(r[1]), int(r[2]), int(r[3]), r[4]
    if pid == 'cf': continue
    if pid in planches:
        im = planches[pid]; x, y, w = 0, 0, im.width; taille = w
    else:
        path = os.path.join(src, pid + '.webp')
        if not os.path.exists(path): continue
        im = Image.open(path).convert('RGB'); taille = 400
    alpha = None if mode == '-' else masque(im, mode)
    for opt in r[5:]:  # petits détails lisibles (marques) : floutés
        bx, by, bw, bh = map(int, opt.split('=')[1].split(','))
        zone = (bx, by, bx + bw, by + bh); im.paste(im.crop(zone).filter(ImageFilter.GaussianBlur(3)), zone)
    if alpha is not None: im.putalpha(alpha)
    im.crop((x, y, x + w, y + w)).resize((taille, taille), Image.LANCZOS).save(os.path.join(out, pid + '.webp'), 'WEBP', quality=90, method=6)
    print('medaillon' if alpha is None else 'ok', pid)
