"""
Fashion taxonomy: turns a product name (+ the brand's colour name) into structured tags.

Product names from these brands are descriptive ("Low rise baggy faux suede cargo trousers in
chocolate"), so a well-built keyword taxonomy recovers garment type, fit, fabric, print and details
for most products without any paid AI. Image analysis (image_color.py) adds the true colour.

Tag types written to product_tags:
  garment      dress, jeans, bomber jacket, cardigan ...
  group        Dresses, Tops, Knitwear, Outerwear, Bottoms, Denim, Co-ords, Footwear, Accessories
  fit          oversized, cropped, wide leg, barrel, baggy, slim, maxi, mini ...
  fabric       denim, faux suede, satin, wool blend, lace, velvet ...
  print        leopard, stripe, check, floral, polka dot, graphic, camo ...
  detail       bow, ruffle, pleated, belted, hooded, off-shoulder, funnel neck ...
  colour       the brand's own colour name family (brown, burgundy, black ...)
"""
from __future__ import annotations

import re

# (keyword or phrase, tag value, group). Longer phrases are matched first, and the words they
# consume are not matched again ("faux leather" never also counts as "leather").
GARMENTS: list[tuple[str, str, str]] = [
    # outerwear
    ("trench coat", "trench coat", "Outerwear"), ("trench", "trench coat", "Outerwear"),
    ("puffer jacket", "puffer jacket", "Outerwear"), ("puffer", "puffer jacket", "Outerwear"),
    ("bomber jacket", "bomber jacket", "Outerwear"), ("bomber", "bomber jacket", "Outerwear"),
    ("biker jacket", "biker jacket", "Outerwear"), ("biker", "biker jacket", "Outerwear"),
    ("trucker jacket", "trucker jacket", "Outerwear"), ("denim jacket", "denim jacket", "Denim"),
    ("harrington", "harrington jacket", "Outerwear"), ("windbreaker", "windbreaker", "Outerwear"),
    ("parka", "parka", "Outerwear"), ("peacoat", "coat", "Outerwear"), ("overcoat", "coat", "Outerwear"),
    ("coat", "coat", "Outerwear"), ("gilet", "gilet", "Outerwear"), ("vest jacket", "gilet", "Outerwear"),
    ("blazer", "blazer", "Outerwear"), ("overshirt", "overshirt", "Outerwear"), ("shacket", "overshirt", "Outerwear"),
    ("jacket", "jacket", "Outerwear"), ("cape", "cape", "Outerwear"), ("trench jacket", "trench coat", "Outerwear"),
    ("flannel shirt", "flannel shirt", "Tops"), ("flannel", "flannel shirt", "Tops"),
    # knitwear & sweats
    ("cardigan", "cardigan", "Knitwear"), ("jumper", "jumper", "Knitwear"), ("sweater", "jumper", "Knitwear"),
    ("pullover", "jumper", "Knitwear"), ("knit vest", "knitted vest", "Knitwear"), ("sweater vest", "knitted vest", "Knitwear"),
    ("knitted polo", "knitted polo", "Knitwear"), ("knit polo", "knitted polo", "Knitwear"),
    ("hoodie", "hoodie", "Sweats"), ("sweatshirt", "sweatshirt", "Sweats"), ("joggers", "joggers", "Sweats"),
    ("sweatpants", "joggers", "Sweats"), ("tracksuit", "tracksuit", "Sweats"), ("track jacket", "track jacket", "Sweats"),
    # dresses & one-pieces
    ("shirt dress", "shirt dress", "Dresses"), ("slip dress", "slip dress", "Dresses"), ("sweater dress", "knit dress", "Dresses"),
    ("knit dress", "knit dress", "Dresses"), ("dress", "dress", "Dresses"), ("jumpsuit", "jumpsuit", "Dresses"),
    ("playsuit", "playsuit", "Dresses"), ("romper", "playsuit", "Dresses"),
    # tops
    ("t-shirt", "t-shirt", "Tops"), ("tee", "t-shirt", "Tops"), ("baby tee", "baby tee", "Tops"),
    ("polo shirt", "polo shirt", "Tops"), ("polo", "polo shirt", "Tops"), ("henley", "henley", "Tops"),
    ("blouse", "blouse", "Tops"), ("shirt", "shirt", "Tops"), ("bodysuit", "bodysuit", "Tops"), ("body", "bodysuit", "Tops"),
    ("corset", "corset top", "Tops"), ("bustier", "corset top", "Tops"), ("camisole", "cami", "Tops"), ("cami", "cami", "Tops"),
    ("tank top", "tank top", "Tops"), ("tank", "tank top", "Tops"), ("vest top", "tank top", "Tops"),
    ("crop top", "crop top", "Tops"), ("tube top", "tube top", "Tops"), ("waistcoat", "waistcoat", "Tops"), ("top", "top", "Tops"),
    # bottoms
    ("jeans", "jeans", "Denim"), ("jean", "jeans", "Denim"), ("jorts", "denim shorts", "Denim"),
    ("cargo trousers", "cargo trousers", "Bottoms"), ("cargo pants", "cargo trousers", "Bottoms"), ("cargos", "cargo trousers", "Bottoms"),
    ("trousers", "trousers", "Bottoms"), ("pants", "trousers", "Bottoms"), ("chinos", "chinos", "Bottoms"),
    ("leggings", "leggings", "Bottoms"), ("skort", "skort", "Bottoms"), ("skirt", "skirt", "Bottoms"),
    ("shorts", "shorts", "Bottoms"), ("short", "shorts", "Bottoms"), ("culottes", "trousers", "Bottoms"),
    # sets
    ("co-ord", "co-ord set", "Co-ords"), ("coord", "co-ord set", "Co-ords"), ("matching set", "co-ord set", "Co-ords"),
    ("suit", "suit", "Co-ords"),
    # shoes & accessories
    ("trainers", "trainers", "Footwear"), ("sneakers", "trainers", "Footwear"), ("boots", "boots", "Footwear"),
    ("boot", "boots", "Footwear"), ("loafers", "loafers", "Footwear"), ("ballet flats", "ballet flats", "Footwear"),
    ("ballerinas", "ballet flats", "Footwear"), ("heels", "heels", "Footwear"), ("sandals", "sandals", "Footwear"),
    ("mules", "mules", "Footwear"), ("slippers", "slippers", "Footwear"),
    ("bag", "bag", "Accessories"), ("belt", "belt", "Accessories"), ("scarf", "scarf", "Accessories"),
    ("hat", "hat", "Accessories"), ("cap", "cap", "Accessories"), ("beanie", "beanie", "Accessories"),
    ("sunglasses", "sunglasses", "Accessories"), ("necklace", "jewellery", "Accessories"), ("earrings", "jewellery", "Accessories"),
]

GENERIC = {"jacket", "top", "coat", "shirt", "dress", "trousers", "t-shirt", "jumper"}

FITS: list[tuple[str, str]] = [
    ("ultra wide leg", "wide leg"), ("wide-leg", "wide leg"), ("wide leg", "wide leg"), ("straight leg", "straight leg"),
    ("straight-leg", "straight leg"), ("barrel", "barrel"), ("balloon", "barrel"), ("horseshoe", "barrel"),
    ("bootcut", "bootcut"), ("flared", "flared"), ("flare", "flared"), ("skinny", "skinny"), ("slim fit", "slim"),
    ("slim", "slim"), ("tapered", "tapered"), ("baggy", "baggy"), ("loose fit", "relaxed"), ("relaxed", "relaxed"),
    ("loose", "relaxed"), ("oversized", "oversized"), ("oversize", "oversized"), ("boxy", "boxy"), ("cropped", "cropped"),
    ("crop", "cropped"), ("longline", "longline"), ("fitted", "fitted"), ("bodycon", "bodycon"), ("a-line", "a-line"),
    ("wrap", "wrap"), ("maxi", "maxi"), ("midi", "midi"), ("mini", "mini"), ("micro", "mini"),
    ("low rise", "low rise"), ("low-rise", "low rise"), ("lowest rise", "low rise"), ("super low rise", "low rise"),
    ("high rise", "high rise"), ("high-rise", "high rise"), ("high waisted", "high rise"), ("high-waisted", "high rise"),
    ("mid rise", "mid rise"), ("double-breasted", "double-breasted"), ("double breasted", "double-breasted"),
]

FABRICS: list[tuple[str, str]] = [
    ("faux leather", "faux leather"), ("vegan leather", "faux leather"), ("leather effect", "faux leather"),
    ("faux suede", "faux suede"), ("suedette", "faux suede"), ("suede effect", "faux suede"), ("suede", "suede"),
    ("leather", "leather"), ("faux fur", "faux fur"), ("fur", "faux fur"), ("teddy", "teddy fleece"),
    ("sherpa", "teddy fleece"), ("borg", "teddy fleece"), ("fleece", "fleece"), ("denim", "denim"),
    ("wool blend", "wool"), ("wool", "wool"), ("cashmere", "cashmere"), ("mohair", "mohair"), ("alpaca", "alpaca"),
    ("cotton", "cotton"), ("poplin", "poplin"), ("linen", "linen"), ("satin", "satin"), ("silk", "silk"),
    ("velvet", "velvet"), ("velour", "velvet"), ("corduroy", "corduroy"), ("cord", "corduroy"), ("lace", "lace"),
    ("mesh", "mesh"), ("sheer", "sheer"), ("chiffon", "chiffon"), ("organza", "organza"), ("tulle", "tulle"),
    ("crochet", "crochet"), ("knitted", "knit"), ("knit", "knit"), ("ribbed", "rib"), ("rib", "rib"),
    ("waffle", "waffle"), ("cable", "cable knit"), ("fisherman", "cable knit"), ("tweed", "tweed"), ("boucle", "boucle"), ("bouclé", "boucle"),
    ("jersey", "jersey"), ("nylon", "nylon"), ("quilted", "quilted"), ("padded", "padded"), ("sequin", "sequin"),
    ("sequinned", "sequin"), ("metallic", "metallic"), ("scuba", "scuba"), ("flannel", "flannel"), ("chambray", "chambray"),
    ("twill", "twill"), ("canvas", "canvas"), ("seersucker", "seersucker"), ("plush", "plush"), ("fluffy", "plush"),
]

PRINTS: list[tuple[str, str]] = [
    ("leopard", "leopard"), ("cheetah", "leopard"), ("animal print", "animal"), ("zebra", "animal"), ("snake", "animal"),
    ("cow print", "animal"), ("floral", "floral"), ("flower", "floral"), ("rose print", "floral"),
    ("pinstripe", "pinstripe"), ("striped", "stripe"), ("stripe", "stripe"), ("breton", "stripe"),
    ("check", "check"), ("checked", "check"), ("plaid", "check"), ("tartan", "check"), ("gingham", "gingham"),
    ("houndstooth", "houndstooth"), ("argyle", "argyle"), ("fair isle", "fair isle"), ("polka dot", "polka dot"),
    ("spot", "polka dot"), ("dotted", "polka dot"), ("camo", "camo"), ("camouflage", "camo"), ("paisley", "paisley"),
    ("graphic", "graphic"), ("slogan", "slogan"), ("logo", "logo"), ("print", "print"), ("printed", "print"),
    ("tie-dye", "tie-dye"), ("tie dye", "tie-dye"), ("abstract", "abstract"), ("geometric", "geometric"),
    ("embroidered", "embroidered"), ("embroidery", "embroidered"), ("colour block", "colour block"),
    ("color block", "colour block"), ("contrast", "contrast"), ("ombre", "ombre"),
]

DETAILS: list[tuple[str, str]] = [
    ("off-the-shoulder", "off-shoulder"), ("off the shoulder", "off-shoulder"), ("off-shoulder", "off-shoulder"),
    ("off shoulder", "off-shoulder"), ("one shoulder", "one-shoulder"), ("one-shoulder", "one-shoulder"),
    ("halter", "halterneck"), ("halterneck", "halterneck"), ("square neck", "square neck"), ("v-neck", "v-neck"),
    ("v neck", "v-neck"), ("scoop neck", "scoop neck"), ("funnel neck", "funnel neck"), ("funnel", "funnel neck"),
    ("mock neck", "mock neck"), ("turtleneck", "roll neck"), ("roll neck", "roll neck"), ("polo collar", "polo collar"),
    ("quarter zip", "quarter zip"), ("1/4 zip", "quarter zip"), ("half zip", "quarter zip"), ("zip-up", "zip"),
    ("zip through", "zip"), ("zip", "zip"), ("hooded", "hooded"), ("hood", "hooded"), ("collar", "collar"),
    ("puff sleeve", "puff sleeve"), ("puff-sleeve", "puff sleeve"), ("balloon sleeve", "puff sleeve"),
    ("cap sleeve", "cap sleeve"), ("sleeveless", "sleeveless"), ("long sleeve", "long sleeve"), ("short sleeve", "short sleeve"),
    ("bow", "bow"), ("ruffle", "ruffle"), ("ruffled", "ruffle"), ("frill", "ruffle"), ("ruched", "ruched"),
    ("draped", "draped"), ("drape", "draped"), ("pleated", "pleated"), ("pleat", "pleated"), ("belted", "belted"),
    ("tie", "tie detail"), ("buckle", "buckle"), ("button", "buttoned"), ("buttoned", "buttoned"), ("snap", "buttoned"),
    ("cut out", "cut-out"), ("cut-out", "cut-out"), ("cutout", "cut-out"), ("open back", "open back"),
    ("backless", "open back"), ("lace trim", "lace trim"), ("lace-trim", "lace trim"), ("fringe", "fringe"),
    ("studded", "studded"), ("embellished", "embellished"), ("distressed", "distressed"), ("ripped", "distressed"),
    ("raw hem", "raw hem"), ("split hem", "split hem"), ("slit", "split hem"), ("pocket", "utility pockets"),
    ("utility", "utility pockets"), ("drawstring", "drawstring"), ("elasticated", "elasticated"), ("shirred", "shirred"),
    ("corset", "corset detail"), ("faux fur trim", "faux fur trim"), ("fur trim", "faux fur trim"), ("asymmetric", "asymmetric"),
]

# Brand colour names -> a small set of colour families that are comparable across brands
COLOUR_FAMILIES: list[tuple[str, str]] = [
    ("off white", "white"), ("off-white", "white"), ("ecru", "cream"), ("cream", "cream"), ("ivory", "cream"),
    ("oatmeal", "cream"), ("stone", "beige"), ("sand", "beige"), ("beige", "beige"), ("taupe", "beige"),
    ("camel", "camel"), ("tan", "camel"), ("toffee", "camel"), ("caramel", "camel"), ("cognac", "camel"),
    ("chocolate", "brown"), ("brown", "brown"), ("mocha", "brown"), ("coffee", "brown"), ("mink", "brown"),
    ("khaki", "khaki"), ("olive", "green"), ("sage", "green"), ("mint", "green"), ("green", "green"), ("forest", "green"),
    ("burgundy", "burgundy"), ("wine", "burgundy"), ("oxblood", "burgundy"), ("bordeaux", "burgundy"), ("maroon", "burgundy"),
    ("plum", "purple"), ("purple", "purple"), ("lilac", "purple"), ("lavender", "purple"), ("violet", "purple"),
    ("red", "red"), ("cherry", "red"), ("rust", "orange"), ("orange", "orange"), ("terracotta", "orange"),
    ("pink", "pink"), ("rose", "pink"), ("blush", "pink"), ("fuchsia", "pink"), ("coral", "pink"),
    ("yellow", "yellow"), ("mustard", "yellow"), ("butter", "yellow"), ("lemon", "yellow"),
    ("navy", "navy"), ("indigo", "blue"), ("denim", "blue"), ("blue", "blue"), ("teal", "blue"), ("turquoise", "blue"),
    ("charcoal", "grey"), ("grey", "grey"), ("gray", "grey"), ("silver", "grey"), ("marl", "grey"),
    ("black", "black"), ("white", "white"), ("gold", "metallic"), ("multi", "multicolour"), ("print", "multicolour"),
    ("leopard", "animal print"),
]


def _norm(text: str) -> str:
    text = (text or "").lower().replace("’", "'").replace("–", " ").replace("-", " ")
    text = re.sub(r"[^a-z0-9/&' ]+", " ", text)
    return f" {re.sub(r'\s+', ' ', text).strip()} "


def _match(text: str, vocab: list[tuple]) -> list[tuple]:
    """Find vocabulary phrases as whole words, longest first, without reusing matched words."""
    hits, used = [], text
    for entry in sorted(vocab, key=lambda e: -len(e[0])):
        # allow simple plurals: "dresses", "jackets"
        rx = re.compile(r"(?<=\s)" + re.escape(entry[0].replace("-", " ")) + r"(?:s|es)?(?=\s)")
        m = rx.search(used)
        if m:
            hits.append(entry)
            used = used[: m.start()] + "#" * (m.end() - m.start()) + used[m.end():]
    return hits


def tag_name(name: str, colour: str | None = None, brand_category: str | None = None) -> list[tuple[str, str]]:
    """Return [(tag_type, tag_value), ...] for one product."""
    text = _norm(name)
    # the colour usually comes after " in " ("... jeans in chocolate"); keep it out of garment matching
    head = text.split(" in ")[0] + " " if " in " in text else text
    # garments come before "with ..." clauses ("maxi dress with cap sleeves")
    garment_text = head.split(" with ")[0] + " " if " with " in head else head

    tags: list[tuple[str, str]] = []
    garments = _match(garment_text, GARMENTS)
    if garments:
        # the garment is normally the last noun in the name ("bomber jacket", "cami top"); when that last
        # word is generic, a more specific garment right before it wins ("trench jacket" -> trench coat)
        pos = {g: garment_text.find(f" {g[0].replace('-', ' ')}") for g in garments}
        ordered = sorted(garments, key=lambda e: (pos[e], len(e[0])))
        g = ordered[-1]
        if g[1] in GENERIC and len(ordered) > 1 and pos[g] - pos[ordered[-2]] <= 20 and ordered[-2][1] not in GENERIC:
            g = ordered[-2]
        tags += [("garment", g[1]), ("group", g[2])]
    elif brand_category:
        tags.append(("group", _group_from_category(brand_category)))

    tags += [("fit", v) for _, v in _match(head, FITS)]
    tags += [("fabric", v) for _, v in _match(head, FABRICS)]
    prints = [v for _, v in _match(text, PRINTS)]
    if len(prints) > 1 and "print" in prints:
        prints.remove("print")          # "leopard print" -> just leopard
    tags += [("print", v) for v in prints]
    tags += [("detail", v) for _, v in _match(head, DETAILS)]

    colour_text = _norm(colour or "") if colour else (" " + text.split(" in ")[-1] + " " if " in " in text else "")
    fam = _match(colour_text, COLOUR_FAMILIES)
    if fam:
        tags.append(("colour", fam[0][1]))

    if ("detail", "faux fur trim") in tags and ("fabric", "faux fur") in tags:
        tags.remove(("fabric", "faux fur"))   # a fur trim is a detail, not the garment's fabric
    # de-duplicate, keep order
    seen, out = set(), []
    for t in tags:
        if t not in seen and t[1]:
            seen.add(t); out.append(t)
    return out


_GROUP_HINTS = [
    ("dress", "Dresses"), ("jean", "Denim"), ("denim", "Denim"), ("coat", "Outerwear"), ("jacket", "Outerwear"),
    ("blazer", "Outerwear"), ("knit", "Knitwear"), ("sweater", "Knitwear"), ("cardigan", "Knitwear"),
    ("sweat", "Sweats"), ("hood", "Sweats"), ("trouser", "Bottoms"), ("pant", "Bottoms"), ("skirt", "Bottoms"),
    ("short", "Bottoms"), ("shirt", "Tops"), ("top", "Tops"), ("t-shirt", "Tops"), ("shoe", "Footwear"),
    ("boot", "Footwear"), ("trainer", "Footwear"), ("bag", "Accessories"),
]


def _group_from_category(cat: str) -> str:
    c = cat.lower()
    for k, g in _GROUP_HINTS:
        if k in c:
            return g
    return "Other"


if __name__ == "__main__":
    for n, c in [
        ("Low rise baggy faux suede cargo trousers in chocolate", None),
        ("AE Lowest Rise Extra Baggy Jean", "Dark wash"),
        ("Bra-Free 90s Cami", "Light Gray"),
        ("Soft-touch funnel neck trench jacket", "Sand"),
        ("ASOS DESIGN satin column maxi dress with cap sleeves in chocolate brown", None),
        ("Out From Under So Soft Oversized Off-The-Shoulder Sweater", "Dark Grey"),
        ("80% DOWN - 20% FEATHER WATER-REPELLENT JACKET", "Black"),
        ("Leopard print faux fur trim bomber jacket", "Brown"),
        ("AE Relaxed Fit Hooded Flannel", None),
        ("Pull&Bear Oversize striped slogan t-shirt in red", None),
        ("Frill-trimmed lace top", "White"),
        ("AE Quarter-Zip Fisherman Sweater", None),
        ("Threadbare classic 1/4 zip knitted polo in chocolate", None),
    ]:
        print(f"{n[:60]:<62}", tag_name(n, c))
