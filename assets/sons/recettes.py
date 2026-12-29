"""Ce que chaque paquet contient : clé, clip source, découpe en secondes, niveau visé et traitements.

S(clé, source, début, fin, niveau, **options). Options : duree et fond → boucle ; tr → régime réel en tr/min ; suivi → bandes (temps, bas, haut) en Hz
de la fréquence d'allumage pour redresser une rampe ; raies → adoucit les raies fixes qui dépassent de plus de tant de dB ; comme → clips dont le timbre sert de modèle ; hp → passe-haut ; ff → filtre ffmpeg."""
DATE = '2026-12-28'

def S(cle, src, de=0, a=None, n=-20, note=None, g=None, **o):
    r = {'cle': cle, 'src': src, 'de': de, 'a': a, 'n': n, 'o': o}
    if note: r['note'] = note
    if g is not None: r['g'] = g
    return r

MONTEE = [(0, 20, 60), (1, 40, 90), (2, 90, 150), (3, 150, 210), (4.3, 215, 260)]; DESCENTE = [(0, 220, 260), (1.5, 130, 190), (3, 70, 110), (4, 40, 60), (9.7, 35, 60)]
RAMPE = 'rampe réelle redressée : le régime intermédiaire est bien enregistré, sa durée est étirée'
M = [('d162510', 0, 4.8), ('d162507', 0, 1.9)]; ML = [('d162502', 4.4, 7)]
MASSEY = [(0, 24, 31), (1.5, 25, 34), (2.4, 33, 46), (3.3, 40, 48), (4, 46, 56), (4.9, 54, 64)]; BM = [('d401552', 0, 3), ('d401555', 0, 2.7)]
def V(cle, src, evs, long, n=-20, seuil=-26, ecart=0.15, **k):
    """Plusieurs variantes prises aux attaques numérotées d'un même enregistrement."""
    return [S(cle, src, 0, 0, n, ev=e, long=long, seuil=seuil, ecart=ecart, **k) for e in evs]
ACCELERE = 'aucun enregistrement à ce régime : boucle réelle accélérée, timbre recalé sur l’original'
PORSCHE = [(0, 50, 80), (1.2, 48, 66), (1.7, 75, 100), (2.6, 56, 75), (3.8, 52, 66), (4.8, 80, 105), (6.1, 125, 160), (6.6, 70, 110), (7.6, 45, 62)]; PM = [('d90404', 5.15, 6.02)]
APRILIA = [(0, 50, 64), (8.6, 48, 64), (11, 50, 80), (12, 60, 100), (12.6, 80, 105), (14, 85, 110), (16, 105, 130), (19, 95, 125), (21, 60, 110)]; AM = [('e388080', 3, 6.5)]
BENNE = [(0, 25, 60), (5, 38, 52), (7, 38, 50), (7.6, 52, 66), (8.2, 66, 84), (8.9, 82, 94), (9.5, 88, 95), (28, 88, 96)]; TRAIN = [(0, 280, 340), (4.9, 290, 340), (6, 380, 480), (7, 530, 680), (8, 720, 880), (9, 880, 1020), (10, 1010, 1130), (10.5, 1040, 1160), (30, 1000, 1200)]
PAQUETS = {
    'base': {'debit': 64, 'sons': [
        # roulement et vent
        S('roule-asphalte', 'd404975', 8.5, 24, -20, 'pris dans une fourgonnette qui roule : contient un peu de son moteur', hp=110, duree=7), S('roule-mouille', 'e396489', 0.5, 12, -20, hp=60, duree=6.5),
        S('roule-gravier', 'd218301', 3, 20, -20, 'pneu de vélo sur un chemin, ralenti d’un quart pour l’alourdir', hp=60, vitesse=0.75, duree=7, tau=0.25), S('frein-crisse', 'e383143', 2.45, 3.65, -21, 'freins d’autobus à l’arrêt, isolés de la rue par un passe-haut', hp=1300, duree=0.75, fond=0.12, tau=0.15), S('derapage', 'd104026', 0.3, 0.95, -20, hp=300, duree=0.5, fond=0.05, tau=0.2), S('ripe', 'd152657', 1.15, 2.2, -19, hp=180, duree=0.75, fond=0.12, tau=0.2),
        S('bande', 'd176215', 8.3, 10.6, -19, 'voiture qui passe sur la bande rugueuse, prise du bord', hp=70, duree=1.7, fond=0.1, tau=0.25), S('vent-route', 'd337692', 0.3, 8.8, -20, 'souffle de vent réel, éclairci : aucun enregistrement libre de vent de carrosserie', hp=140, duree=5, ff='highshelf=f=900:g=8'),
        # voiture
        *V('porte-ouvre', 'd387983', [0], 0.42, -18), *V('porte-ouvre', 'e349846', [0], 0.7, -18), *V('porte-ferme', 'd387983', [1], 0.5, -17), *V('porte-ferme', 'e349846', [1], 0.9, -17), S('porte-ferme', 'd173009', 0.1, None, -17),
        *V('interrupteur', 'd249931', [0], 0.2, -20, hp=120), *V('interrupteur', 'd249931', [1], 0.2, -20, hp=120), S('frein-main', 'd200974', 0.27, 1.0, -20), S('frein-main', 'd173007', 0.08, None, -20), S('vitesse', 'd123016', 0.96, 1.25, -20, 'claquement pris sur un essai d’embrayage'),
        S('choc', 'd346300', 3.55, 6.4, -15, sortie=0.6), S('chute', 'd346695', 0.55, None, -17), S('chute', 'd187136', 0.3, None, -17), S('bosse', 'd322923', 1.72, 2.4, -18, 'hayon qui claque, tenu dans le grave', ff='lowpass=f=500', sortie=0.2),
        *V('joint', 'e84909', [0, 2, 9], 0.16, -18, seuil=-7, ecart=0.12, hp=40), S('flaque', 'e393764', 0.15, 1.5, -20, entree=0.15, sortie=0.6), S('klaxon', 'd331540', 10.9, 12.5, -16, 'attaque réelle, puis tenue en boucle', attaque=0.35, duree=0.9, fond=0.04, plat=False), *V('klaxon-court', 'd331542', [1], 0.65, -16, ecart=0.3, sortie=0.15),
        # attelage, atelier
        *V('attelage', 'd165167', [2], 0.7, -17, seuil=-14, sortie=0.2), *V('attelage', 'd165167', [3], 0.75, -17, seuil=-14, sortie=0.2), S('chaine', 'd340534', 0.08, None, -20, sortie=0.1), *V('cliquet', 'd386205', [3, 4], 0.5, -19), S('cliquet', 'd386203', 0, 0.3, -19), S('cliquet', 'd340577', 0.1, None, -19),
        S('cle-choc', 'd340544', 0.1, 1.5, -19, sortie=0.12), *V('marteau', 'd378684', [6, 13, 20], 0.3, -18), *V('marteau', 'd340493', [2, 4], 0.45, -18), S('sangle', 'd249159', 1.1, 3.0, -20), *V('tole', 'd340498', [3, 7], 0.45, -18), *V('tic', 'd399012', [9, 14], 0.12, -20), S('grince', 'd395041', 0.15, 0.95, -20, sortie=0.15), S('grince', 'd395041', 3.7, 4.5, -20, sortie=0.15),
        *V('poser', 'd164587', [0], 0.22, -19, ecart=0.1), S('prendre', 'd396429', 0.3, 0.9, -20), S('page', 'd211246', 0.25, 1.4, -20), S('page', 'e371897', 0, 0.9, -20), S('photo', 'd338219', 0, None, -19),
        # pas
        *V('pas-dur', 'd431902', [2, 3, 5], 0.3, -20), S('pas-dur', 'd166509', 0, 0.35, -20), *V('pas-gravier', 'd398778', [1, 3, 6, 8], 0.42, -20, seuil=-18, ecart=0.25), *V('pas-herbe', 'd48248', [0, 1, 2, 3], 0.4, -20, seuil=-20, ecart=0.25),
        *V('pas-sable', 'd335181', [0], 0.45, -20), *V('pas-neige', 'd379207', [5, 10, 13, 18], 0.4, -20, seuil=-14, hp=80), *V('pas-boue', 'd30934', [0, 2, 4], 0.36, -20), *V('pas-bois', 'd119914', [2, 3, 4], 0.35, -20, hp=60), *V('pas-metal', 'd422687', [0, 1], 0.4, -20), S('pas-metal', 'd421134', 0.03, None, -20), *V('pas-mouille', 'd189229', [0, 3], 0.4, -20, seuil=-16, ecart=0.2, hp=80)]},
    'habitacle': {'debit': 56, 'sons': [
        S('rideau', 'd367328', 1, 2.6, -20, 'rideau dans le vent', hp=90, entree=0.1, sortie=0.4), S('tiroir', 'd336514', 8.0, 8.9, -19), S('tiroir', 'd50733', 0, None, -19), *V('placard', 'd95003', [0, 1, 6], 0.55, -19), S('placard', 'd150367', 0, None, -19),
        S('vaisselle', 'd322394', 0.25, 1.2, -20, sortie=0.2), S('vaisselle', 'd322395', 0.2, None, -20, sortie=0.1), S('vaisselle', 'd378309', 1.55, 2.4, -20, sortie=0.2), S('bouteille', 'e235605', 0.6, 3.9, -20, sortie=0.4), S('bouteille', 'd416288', 0.2, None, -21), S('ceinture', 'd379037', 1.15, 1.8, -20, hp=120),
        S('vitre', 'd329610', 2.85, 3.25, -20, hp=80), S('grince-meuble', 'e109197', 0.1, 0.9, -20, 'grincement d’un siège de voiture', hp=100, sortie=0.15), S('grince-meuble', 'd117289', 0.05, None, -20, hp=100, sortie=0.1), S('coffre', 'd322923', 1.7, 2.7, -17, sortie=0.2),
        S('essuie-glaces', 'd237381', 1.0, 15.5, -20, hp=60, duree=4.95, fond=0.12, plat=False), S('ventilation', 'd431817', 6, 23.5, -20, duree=5), S('frigo', 'd200979', 1, 21, -20, duree=5), S('clignotant', 'd249931', 0.66, 1.42, -21, 'aucun clignotant libre trouvé : les deux clics réels d’un interrupteur, au rythme d’un clignotant', hp=200, exact=True), S('vitre-moteur', 'd329610', 3.45, 5.5, -20, hp=80, duree=1.3, fond=0.12)]},
    'meteo': {'debit': 64, 'sons': [
        S('pluie', 'd202898', 0.5, 18, -20, 'pluie dans une flaque', hp=60, duree=8, fond=0.8), S('averse', 'd380153', 0.5, 11.5, -20, hp=60, duree=7, fond=0.8), S('pluie-tole', 'd415236', 0.2, 9.9, -20, hp=60, duree=7, fond=0.6), S('pluie-vitre', 'd369492', 0.3, 15.4, -20, 'pluie depuis l’intérieur d’une voiture', hp=60, duree=7, fond=0.6),
        S('tonnerre-pres', 'd191992', 1.2, 11, -14, hp=18, entree=0.05, sortie=3), S('tonnerre-pres', 'd336314', 1.6, 11, -14, hp=18, entree=0.1, sortie=3), S('tonnerre-loin', 'd434352', 4.5, 13, -17, hp=18, entree=0.4, sortie=2.5), S('tonnerre-loin', 'd194849', 1.8, 13, -17, hp=18, entree=0.3, sortie=3)]},
    'monde': {'debit': 56, 'sons': [
        S('vent', 'd337692', 0.3, 8.8, -20, hp=45, duree=5.8, fond=1.3), S('vent-siffle', 'd45642', 0.2, 11, -20, 'vent qui siffle : cols et canyons seulement', hp=50, duree=8, fond=0.9), S('feuilles', 'd238040', 0.2, 9, -20, hp=70, duree=6.5, fond=0.7), S('oiseaux', 'd379251', 0.1, None, -22, hp=1300, duree=6.4, fond=0.7), S('grillons', 'd220281', 1, 25, -20, hp=300, duree=7, fond=0.7),
        S('vagues', 'e364694', 0.3, 21.3, -20, hp=40, duree=14, fond=1.2, plat=False), S('grenouilles', 'd348266', 0.5, 13, -20, hp=150, duree=8, fond=0.7), S('chouette', 'd157870', 2.6, 6.2, -20, hp=150, ff='lowpass=f=2600', entree=0.2, sortie=0.4), S('merle', 'd189521', 0, None, -20, hp=700, sortie=0.2), S('merle', 'd189529', 0, None, -20, hp=700, sortie=0.2), S('merle', 'd189523', 0, None, -20, hp=700, sortie=0.2), S('merle', 'd388072', 0, 4.4, -20, hp=700, entree=0.1, sortie=0.4),
        S('herbes', 'd380941', 0.2, 5.9, -20, 'vent dans de hautes herbes', hp=250, duree=4.2, fond=0.8, tau=0.3), S('cigales', 'd20062', 1, 21, -20, 'cigale de Corse', hp=900, duree=6, fond=0.7),
        S('mouette', 'd174896', 0.42, 1.35, -20, hp=650, sortie=0.2), S('mouette', 'd174896', 1.55, 2.4, -20, hp=650, sortie=0.2), S('mouette', 'd174896', 0.42, 3.5, -20, hp=650, sortie=0.3), S('corbeau', 'e328846', 0.02, 3.7, -20, hp=250, sortie=0.2), S('corbeau', 'e328846', 11.2, 13.5, -20, hp=250, sortie=0.2),
        S('pic', 'd389304', 0.75, 2.5, -20, hp=300, sortie=0.2), S('pic', 'd389304', 6.65, 8.4, -20, hp=300, sortie=0.2), S('troglodyte', 'd351649', 0.9, 5.2, -20, 'troglodyte des canyons', hp=2000, sortie=0.3), S('grue', 'd424141', 0.45, None, -20, 'grues au bord d’un lac suédois', hp=350, entree=0.05, sortie=0.2)]},
    'camion': {'debit': 64, 'sons': [
        S('charge', 'd268526', 4, 19, -20, 'camion de pompiers au ralenti', tr=790, duree=3.2), S('charge', 'd406194', 7.3, 8.25, -20, 'camion-benne qui monte en régime, rampe réelle redressée', tr=1250, cyl=6, suivi=BENNE, duree=0.75), S('charge', 'd406194', 9.6, 14.6, -20, 'camion-benne en plein effort', tr=1840, duree=2.6),
        S('demarrage', 'd379381', 0, 3.6, -18, 'autobus diesel', sortie=0.6), S('arret', 'd379381', 12.4, 15.2, -20, 'autobus diesel', sortie=0.4), S('air', 'd393663', 0.45, 2.2, -18, sortie=0.6)]},
    'essence': {'debit': 64, 'sons': [
        S('charge', 'd269771', 0.2, None, -23, 'ralenti réel d’un 1,6 L', hp=48, tr=885, duree=3, comme=M, comme_force=0.6), S('charge', 'd162507', 0, None, -20, tr=1290, duree=1.5), S('charge', 'd162499', 0.95, 1.55, -20, RAMPE, tr=1900, suivi=MONTEE, duree=0.5, comme=M, comme_force=0.5), S('charge', 'd162510', 0, None, -20, tr=2560, duree=3.6),
        S('charge', 'd162499', 1.75, 2.45, -20, RAMPE, tr=3600, suivi=MONTEE, duree=0.6), S('charge', 'd162499', 2.45, 3.25, -20, RAMPE, tr=4800, suivi=MONTEE, duree=0.65), S('charge', 'd162513', 0, None, -20, tr=6220, duree=1.2),
        S('lache', 'd269771', 0.2, None, -23, 'ralenti réel d’un 1,6 L', hp=48, tr=885, duree=3, comme=ML, comme_force=0.6), S('lache', 'd162502', 4.4, 6.9, -20, tr=1330, suivi=DESCENTE, degre=1, duree=2), S('lache', 'd162502', 2.95, 3.85, -20, RAMPE, tr=2100, suivi=DESCENTE, duree=0.7), S('lache', 'd162502', 1.95, 2.9, -20, RAMPE, tr=3150, suivi=DESCENTE, duree=0.75), S('lache', 'd162502', 0.9, 1.85, -20, RAMPE, tr=4600, suivi=DESCENTE, duree=0.75), S('lache', 'd162502', 0.05, 0.8, -20, RAMPE, tr=6200, suivi=DESCENTE, duree=0.6),
        S('demarrage', 'd162526', 0.2, 3.4, -18, sortie=0.6), S('arret', 'd250009', 13, 15.2, -20, 'autre voiture à essence', sortie=0.4)]},
    'diesel': {'debit': 64, 'sons': [
        S('charge', 'd401552', 0, None, -21, tr=840, duree=2.6), S('charge', 'd340652', 2.75, 3.6, -20, 'tracteur diesel, redressé et rapproché de la berline', tr=1300, suivi=MASSEY, duree=0.65, comme=BM, comme_force=0.75), S('charge', 'd401555', 0, None, -20, tr=1990, duree=2.3, raies=9), S('charge', 'd401551', 0, None, -20, tr=3190, duree=1.6, raies=9),
        S('demarrage', 'd401558', 0, None, -18, sortie=0.5), S('arret', 'd340682', 1.6, None, -20, 'arrêt d’un tractopelle', sortie=0.3)]},
    'six': {'debit': 64, 'sons': [
        S('charge', 'd113216', 4, 14.5, -21, 'six à plat Porsche au ralenti', tr=1200, cyl=6, duree=3), S('charge', 'd90404', 4.2, 4.85, -20, RAMPE, tr=1740, cyl=6, suivi=PORSCHE, duree=0.5), S('charge', 'd90404', 5.15, 6.02, -20, RAMPE, tr=2560, cyl=6, suivi=PORSCHE, duree=0.7),
        S('charge', 'd90404', 5.15, 6.02, -20, ACCELERE, tr=2560, cyl=6, suivi=PORSCHE, vitesse=1.5, duree=0.45, comme=PM, comme_force=0.6), S('charge', 'd90404', 5.15, 6.02, -20, ACCELERE, tr=2560, cyl=6, suivi=PORSCHE, vitesse=2.2, duree=0.3, comme=PM, comme_force=0.6),
        S('lache', 'd113216', 4, 14.5, -22, 'six à plat Porsche au ralenti', tr=1200, cyl=6, duree=3), S('lache', 'd90404', 6.12, 6.6, -20, RAMPE, tr=2000, cyl=6, suivi=PORSCHE, duree=0.36), S('lache', 'd90404', 6.12, 6.6, -20, ACCELERE, tr=2000, cyl=6, suivi=PORSCHE, vitesse=1.6, duree=0.22, comme=PM, comme_force=0.4), S('lache', 'd90404', 5.15, 6.02, -20, 'aucun enregistrement à ce régime : boucle en charge accélérée et adoucie', tr=2560, cyl=6, suivi=PORSCHE, vitesse=2, duree=0.33, ff='lowpass=f=1300'),
        S('demarrage', 'd113215', 0, 4.2, -18, sortie=0.6), S('arret', 'd113217', 1.5, 3.7, -20, sortie=0.3)]},
    'bicylindre': {'debit': 64, 'sons': [
        S('charge', 'd432304', 0.2, 10.5, -21, 'Yamaha XSR700, vrai bicylindre, au ralenti', tr=1350, duree=3, comme=AM, comme_force=0.4), S('charge', 'e388080', 3, 6.5, -20, 'moto Aprilia, régime redressé', tr=1710, suivi=APRILIA, duree=2.4), S('charge', 'e388080', 12.7, 13.9, -20, 'moto Aprilia, montée réelle redressée', tr=2590, suivi=APRILIA, duree=0.9), S('charge', 'e388080', 15.8, 18.6, -20, 'moto Aprilia, régime redressé', tr=3400, suivi=APRILIA, duree=1.8),
        S('charge', 'e388080', 15.8, 18.6, -20, ACCELERE, tr=3400, suivi=APRILIA, vitesse=1.45, duree=1.2, comme=AM, comme_force=0.6), S('demarrage', 'd23218', 0, 2.4, -18, 'BMW 1150 GS bicylindre', sortie=0.6), S('arret', 'd23218', 2.9, 4.5, -20, 'BMW 1150 GS qui cale', sortie=0.3)]},
    # mouvements et rives : l'eau n'est chargée que lorsqu'on s'en approche
    'eau': {'debit': 64, 'sons': [
        *[S('pas-eau', 'd249911', t, t + 0.55, -20, hp=90, sortie=0.12) for t in (3.08, 3.83, 4.57, 5.23, 5.88, 6.55)], *[S('nage', 'd382649', a, b, -20, 'éclaboussures dans une baignoire', hp=80, entree=0.05, sortie=0.35) for a, b in ((2.0, 3.6), (4.05, 5.35), (7.72, 9.1))],
        S('plouf', 'd398032', 0, None, -18, hp=60, sortie=0.2), S('plouf', 'd382649', 5.95, 7.3, -18, 'éclaboussures dans une baignoire', hp=60, sortie=0.3), S('plongeon', 'd320330', 2.2, 5.9, -16, 'saut dans une piscine, ralenti pour l’alourdir', hp=35, vitesse=0.75, sortie=0.6), S('plongeon', 'd243519', 0.95, None, -16, 'saut dans une piscine, ralenti pour l’alourdir', hp=35, vitesse=0.7, sortie=0.6),
        S('roue-eau', 'd186746', 0.1, None, -19, 'eau projetée sur du goudron', hp=60, vitesse=0.7), S('roue-eau', 'd186747', 0, None, -19, 'eau projetée sur du goudron', hp=60, vitesse=0.75), S('roue-eau', 'd186748', 0, None, -19, 'eau projetée sur du goudron', hp=60, vitesse=0.8), S('roue-eau', 'd249911', 1.36, 1.95, -19, hp=60, vitesse=0.75, sortie=0.15),
        S('bulles', 'd332658', 1, 2.8, -20, 'bulles soufflées dans l’eau par un tuyau', hp=60, entree=0.05, sortie=0.4), S('bulles', 'd332658', 6.2, 8.2, -20, 'bulles soufflées dans l’eau par un tuyau', hp=60, entree=0.05, sortie=0.4), S('sous-eau', 'd190915', 8, 20.5, -22, 'hydrophone dans un lavabo qui se remplit, aigus retirés', hp=40, duree=7, fond=0.8, ff='lowpass=f=900'),
        S('clapot', 'e390287', 4, 23, -20, 'lac Biwa, au Japon', hp=60, duree=12, fond=1.2, plat=False), S('ruisseau', 'd403049', 0.1, None, -20, 'ruisseau de forêt en Suède', hp=70, duree=8, fond=0.7)]},
    'pont': {'debit': 56, 'sons': [
        S('moteur', 'e394731', 2, 17.5, -20, 'moteur électrique d’une pompe de piscine, faute de pont élévateur libre', hp=45, duree=5, fond=0.6), S('descente', 'd180935', 0.2, None, -22, 'jet de vapeur assourdi : tient lieu d’huile qui redescend', hp=120, duree=2.5, fond=0.3, ff='lowpass=f=2200'),
        *[S('cran', 'd386205', t, t + 0.16, -20, 'cliquet de clé, ralenti pour l’alourdir', hp=80, vitesse=0.55, sortie=0.06) for t in (0, 1.665, 2.925)], S('arret', 'd386205', 4.53, 4.8, -19, 'cliquet de clé, ralenti pour l’alourdir', hp=60, vitesse=0.45, sortie=0.12)]},
    'electrique': {'debit': 56, 'sons': [S('charge', 'd141273', 5.1, 9.9, -20, 'démarrage d’un train électrique, sifflement montant redressé à hauteur fixe', tr=4000, hp=180, suivi=TRAIN, H=1, cible=640, duree=2.6, fond=0.35), S('demarrage', 'd249931', 0.66, 1.0, -22, 'clic d’interrupteur : un moteur électrique ne démarre pas', hp=120)]},
    'recolte': {'debit': 56, 'sons': [
        # gestes : une boucle chacun, arrêtable à tout moment
        S('ramasser', 'd180686', 2.6, 5.2, -21, 'affaires remuées dans un bagage : froissement', hp=90, duree=1.9, fond=0.15, tau=0.5, force=0.5), S('remuer', 'd265311', 4.0, 6.4, -21, 'petites pièces de métal remuées dans une caisse à outils', hp=120, duree=1.8, fond=0.12, plat=False),
        S('scier', 'd319640', 0.2, 6.25, -20, hp=90, duree=4.6, fond=0.1, plat=False), S('demonter', 'd386202', 0, None, -20, hp=60, exact=True),
        # gain, un par matière
        S('gain-ferraille', 'e348032', 1.05, 1.62, -19, 'objets renversés d’un comptoir', sortie=0.2), S('gain-bois', 'd349268', 0.28, 0.98, -19, sortie=0.15), S('gain-bois', 'd349272', 0.3, 1.0, -19, sortie=0.15), S('gain-cuivre', 'd421154', 0.02, 0.6, -21, 'petite pièce de métal agitée', hp=200, sortie=0.3), S('gain-tissu', 'd13849', 0.98, 1.5, -21, 'vêtement froissé', hp=80, entree=0.02, sortie=0.15)]},
    # un avertisseur par famille de véhicule : attaque réelle, puis tenue en boucle. L'énergie est entre 300 et 2600 Hz, sinon la cabine l'étouffe
    'klaxons': {'debit': 64, 'sons': [
        S('mini', 'd379034', 1.3, 1.9, -16, 'avertisseur de voiture à deux notes, un peu relevé pour une citadine', hp=80, vitesse=1.12, attaque=0.12, duree=0.27, fond=0.04, plat=False),
        S('sport', 'e118807', 2.16, 2.86, -16, 'Ford Mustang de 1985', hp=80, attaque=0.03, duree=0.25, fond=0.02, plat=False),
        S('fourgon', 'd331542', 4.36, 5.0, -16, 'Dodge Charger, assez grave pour un fourgon', hp=80, attaque=0.12, duree=0.35, fond=0.04, plat=False),
        S('pickup', 'e349922', 2.53, 2.94, -16, 'avertisseur de 4x4', hp=80, attaque=0.05, duree=0.25, fond=0.02, plat=False),
        S('bus', 'e83465', 1.35, 1.79, -16, 'Honda Accord, abaissée pour un minibus', hp=80, vitesse=0.94, attaque=0.1, duree=0.3, fond=0.04, plat=False),
        S('camion', 'e68999', 0.35, 1.5, -16, 'corne à air comprimé, abaissée pour un camion', hp=60, vitesse=0.72, attaque=0.25, duree=1.1, fond=0.06, plat=False),
        # klaxons à trouver, montés à la place de celui d'origine ; la trompe d'air de camion reprend « camion »
        S('deux-tons', 'e83465', 1.35, 1.79, -16, 'Honda Accord, relevée : deux trompes en accord', hp=80, vitesse=1.15, attaque=0.05, duree=0.28, fond=0.02, plat=False),
        S('ancien', 'd371853', 0.1, 2.0, -16, 'vieux klaxon de voiture', hp=80, attaque=0.05, duree=1.0, fond=0.02, plat=False),
        S('musique', 'e68999', 0.34, 1.0, -16, 'phrase originale de sept notes, composée pour le jeu et jouée par une seule trompe réelle, transposée note par note', hp=80, air=[(0, .17), (7, .17), (4, .17), (9, .34), (5, .17), (2, .17), (0, .42), (None, .14)], exact=True),
        S('locomotive', 'd278176', 11.55, 12.42, -16, 'corne de locomotive, un peu abaissée', hp=60, vitesse=0.85, attaque=0.1, duree=0.3, fond=0.02, plat=False),
        S('poire', 'd397807', 0, None, -18, 'klaxon jouet que l’on presse, très abaissé, faute de vraie trompe à poire libre', hp=80, vitesse=0.4, exact=True)]},
}
