import html
import re
import unicodedata

_MINOR = set("a al ante con de del e el en la las los o para por sin sobre su sus u y".split())
_ACRONYMS = set(
    "ICE CCSS INS MOPT CONAVI FONATEL BCIE BCR RL SRL LLC DMCC GMBH AGK NEC BVI PC IBM GBM II III IV TI "
    "S.A. S.R.L. R.L. S.A.S. S.A.S".split()
)


def collapse(text: str) -> str:
    return re.sub(r"[\u200b\s]+", " ", text).strip()


def plain(markup: str | None) -> str:
    return collapse(html.unescape(re.sub(r"<[^>]+>", " ", markup or "")))


def fold(text: str) -> str:
    """Lowercase without accents."""
    return "".join(c for c in unicodedata.normalize("NFD", text) if not unicodedata.combining(c)).lower()


def slug(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", fold(text)).strip("-")


def readable(text: str) -> str:
    """SICOP publishes names in capitals; make them readable."""
    clean = collapse(text)
    clean = re.sub(r",?\s+SOCIEDAD AN[OÓ]NIMA$", " S.A.", clean, flags=re.I)
    clean = re.sub(r",?\s+(SOCIEDAD DE RESPONSABILIDAD LIMITADA|LIMITADA)$", " Ltda.", clean, flags=re.I)
    if clean != clean.upper() and not clean.endswith((" S.A.", " Ltda.")):
        return clean

    def word(i: int, w: str) -> str:
        # Words without vowels are almost always acronyms (CFS, DCN, BV).
        if re.sub(r"[(),]", "", w) in _ACRONYMS or w == "Ltda." or not re.search(r"[AEIOUÁÉÍÓÚÜY]", w, re.I):
            return w
        low = w.lower()
        if i > 0 and low in _MINOR:
            return low
        return re.sub(r'(^|[(\-/."“])([^\W\d_])', lambda m: m[1] + m[2].upper(), low)

    return " ".join(word(i, w) for i, w in enumerate(clean.split(" ")))


def sentence(text: str) -> str:
    """Like `readable`, but only the first letter is capitalized."""
    clean = collapse(text)
    return clean if clean != clean.upper() else clean[:1].upper() + clean[1:].lower()
