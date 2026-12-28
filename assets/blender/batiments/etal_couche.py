"""Range les quatre rendus d'etal.py dans la couche « etal » : trois étals (224 px) puis les rayonnages (352 px) ; le bleu du relief porte la découpe."""
import sys
from PIL import Image, ImageFilter
import os
D, T = sys.argv[1:3]; S = 1024; coul = Image.new('RGB', (S, S), (60, 44, 32)); mas = Image.new('L', (S, S), 0); y = 0
for nom, h in (('epicerie', 224), ('cafe', 224), ('outils', 224), ('rayons', 352)):
    im = Image.open(os.path.join(D, nom + '.png')).convert('RGBA').resize((S, h), Image.LANCZOS); a = im.getchannel('A'); f = Image.new('RGBA', im.size, (60, 44, 32, 0)); f.alpha_composite(im)
    # les bords reprennent la couleur de l'objet voisin : pas de liseré quand la texture est réduite
    net = im.convert('RGB'); flou = Image.composite(net, Image.new('RGB', im.size), a).filter(ImageFilter.GaussianBlur(3)); poids = a.filter(ImageFilter.GaussianBlur(3)); px, pw = flou.load(), poids.load(); b = Image.new('RGB', im.size)
    pb = b.load()
    for j in range(h):
        for i in range(S): w = pw[i, j]; pb[i, j] = tuple(min(255, c * 255 // w) for c in px[i, j]) if w > 3 else (60, 44, 32)
    coul.paste(Image.composite(net, b, a.point(lambda v: 255 if v > 250 else 0)), (0, y)); mas.paste(a, (0, y)); y += h
coul.save(os.path.join(T, 'etal_c.jpg'), quality=88); g = Image.new('L', (S, S), 128); Image.merge('RGB', (g, g, mas)).resize((512, 512), Image.LANCZOS).save(os.path.join(T, 'etal_n.jpg'), quality=92, subsampling=0)
