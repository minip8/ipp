"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a repeated search for the best remaining language over all matching entries."""
import json, random, re, importlib.util, pathlib
from fractions import Fraction

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(wishes, supported):
    entries = [(m[1], Fraction(m[2] or 1)) for m in re.finditer(r"([a-z]+(?:-[A-Z]+)?|\*)(?:;q=([\d.]+))?", wishes)]
    left = []
    for i, tag in enumerate(supported):
        best = None
        for j, (target, weight) in enumerate(entries):
            level = 3 if target == tag else 2 if tag.startswith(target + "-") else 1 if target == "*" else 0
            if level and (best is None or level > best[0]): best = (level, weight, j)
        if best: left.append((best[1], -best[2], -i))
    out = []
    while left:
        left.remove(top := max(left))
        out.append(supported[-top[2]])
    return out


def case(id, hidden, wishes, supported, explanation=None):
    targets = [e.strip().split(";")[0] for e in wishes.split(",")]
    assert len(set(targets)) == len(targets) and len(set(supported)) == len(supported), id
    got = mod.Solution().rankLanguages(wishes, list(supported))
    if len(supported) <= 1000: assert got == brute(wishes, supported), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "rankLanguages", "args": [wishes, supported]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def weight(rng):
    x = rng.randint(0, 9)
    if x < 3: return ""
    return ";q=" + rng.choice(["0", "1", "0.0", "0.000", "1.0", "1.000", "0.5", "0.50", "0.500", "0.05", f"0.{rng.randint(1, 9)}", f"0.{rng.randint(0, 999):03}"])


def rand(rng, languages, regions, wanted, offered):
    tags = languages + [f"{l}-{r}" for l in languages for r in regions]
    targets = rng.sample(tags + ["*"], min(wanted, len(tags) + 1))
    text = targets[0] + weight(rng)
    for t in targets[1:]: text += rng.choice([",", ", "]) + t + weight(rng)
    return text, rng.sample(tags, min(offered, len(tags)))


rng = random.Random(8)
tests = [
    case("s1", False, "fr-CA, fr;q=0.5, *;q=0.7, de;q=0", ["de-AT", "en-US", "fr", "fr-CA", "fr-FR"],
         "fr-CA has weight 1 and en-US 0.7 from \"*\". The entry \"fr\" decides about fr and fr-FR (0.5), and \"de\" about de-AT (0)."),
    case("s2", False, "en-GB,es-MX,en-US", ["en-US", "en", "es-ES", "en-GB"],
         "Both matched languages have weight 1, so they follow the order of the wishes. No entry matches en or es-ES."),
    case("s3", False, "pt, pt-BR;q=0.3, ja", ["ja-JP", "pt-BR", "pt-PT", "pt"],
         "The entry pt-BR decides about pt-BR although pt comes first and has a higher weight. The other two pt languages keep the order of the supported list."),
    case("h-star-first", True, "*, en;q=0.9, en-US;q=0.8", ["en-US", "en-GB", "nl", "en", "sv-SE"]),
    case("h-nothing", True, "xx, yy-ZZ;q=0.4", ["en", "yy", "yy-AA", "xxx", "xxx-AA"]),
    case("h-language-is-not-a-prefix", True, "fr, fro;q=0.2", ["fro-BE", "fr-BE", "frr", "fro", "fr"]),
    case("h-all-unwanted", True, "*;q=0, de;q=0.0, de-CH;q=0.000", ["de", "it", "de-CH", "de-AT", "da"]),
    case("h-equal-weights", True, "aa;q=0.5, bb;q=0.50, cc;q=0.500, dd;q=1.0, ee, ff;q=1", ["ff", "ee", "dd", "cc", "bb", "aa"]),
    case("h-close-weights", True, "aa;q=0.05,bb;q=0.5,cc;q=0.051,dd;q=0.499,ee;q=0.001,ff;q=0", ["ff", "ee", "dd", "cc", "bb", "aa"]),
    case("h-region-does-not-widen", True, "zh-TW", ["zh", "zh-CN", "zh-HK"]),
    case("h-star-only", True, "*", ["zz", "aa", "mm-MM"]),
]
LANGS = ["en", "fr", "de", "es", "fil", "fi", "pt", "ja", "zh", "it"]
REGIONS = ["US", "CA", "GB", "DE", "FR", "AT", "CH"]
for i, a in enumerate([(LANGS[:2], REGIONS[:2], 4, 6), (LANGS[:3], REGIONS[:4], 8, 12), (LANGS, REGIONS[:3], 15, 30), (LANGS, REGIONS, 40, 80)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
letters = "abcdefghijklmnopqrstuvwxyz"
many = sorted({"".join(rng.choices(letters, k=rng.choice([2, 3]))) for _ in range(700)})
regions = [a + b for a in "ABCDEF" for b in "UVWXYZ"]
tests.append(case("h-large", True, *rand(rng, many, regions, 8000, 8000)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
