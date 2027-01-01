"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against building every row of tiles."""
import json, random, importlib.util, itertools, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

ELEMENTS = """H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr
Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os
Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc
Lv Ts Og""".split()
assert len(ELEMENTS) == 118

def brute(word, symbols):
    """Grow every row of tiles that still agrees with the word, and count the finished ones."""
    rows, done = [()], 0
    while rows:
        longer = []
        for row in rows:
            for s in symbols:
                text = "".join(row + (s,)).upper()
                if text == word.upper(): done += 1
                elif word.upper().startswith(text): longer.append(row + (s,))
        rows = longer
    return done % 1_000_000_007


def solve(word, symbols):
    got = mod.Solution().countSpellings(word, list(symbols))
    if len(word) <= 12: assert got == brute(word, symbols), (word, symbols)
    return got


def case(id, hidden, word, symbols, explanation=None):
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "countSpellings", "args": [word, symbols]}], "expected": [solve(word, symbols)]}
    if explanation: t["explanation"] = explanation
    return t


def spell(rng, n, symbols):
    """A word of n or n + 1 letters that has at least one spelling."""
    out = "".join(rng.choice(symbols) for _ in range(n))
    return out[:n] if out[:n][-1].islower() or len(out) == n or not out[n].islower() else out[:n + 1]


rng = random.Random(318)
ab = ["A", "B", "Aa", "Ab", "Ba", "Bb"]
for bits in range(1, 64):
    some = [s for i, s in enumerate(ab) if bits >> i & 1]
    for n in range(1, 6):
        for letters in itertools.product("ab", repeat=n): solve("".join(letters), some)
for _ in range(200): solve(spell(rng, rng.randint(1, 10), ELEMENTS), ELEMENTS)

mixed = "".join(c.upper() if rng.random() < 0.5 else c.lower() for c in spell(rng, 60000, ELEMENTS))
tests = [
    case("s1", False, "Bacon", ["B", "Ba", "C", "Ac", "Co", "O", "N"], "Ba C O N, Ba Co N and B Ac O N."),
    case("s2", False, "SNOB", ["Sn", "S", "No", "O", "N"], "Nothing in the list ends with the letter b, so the last letter cannot be covered."),
    case("s3", False, "coco", ["Co", "O", "C"], "Each \"co\" is either Co or C O: Co Co, Co C O, C O Co and C O C O."),
    case("h-one-letter", True, "k", ["K"]),
    case("h-half-a-symbol", True, "h", ["He", "O"]),
    case("h-only-pairs", True, "HeHeHe", ["He"]),
    case("h-odd-pairs", True, "hehehehe" + "h", ["He"]),
    case("h-dead-end", True, "nacl", ["Na", "N", "Ac", "L"]),
    case("h-swapped", True, "oc", ["Co"]),
    case("h-gap-inside", True, "cocojcoco", ["C", "O", "Co"]),
    case("h-real-word", True, "sNiCkErNeSs", ELEMENTS),
    case("h-just-over-the-modulus", True, "o" * 44, ["O", "Oo"]),
    case("h-rand-30", True, spell(rng, 30, ELEMENTS), ELEMENTS),
    case("h-rand-1000", True, spell(rng, 1000, ELEMENTS), ELEMENTS),
    case("h-large-mixed-case", True, mixed, ELEMENTS),
    case("h-large-one-letter", True, "a" * 100000, ["A", "Aa"]),
    case("h-large-fails-at-the-end", True, "SiCo" * 24999 + "SiJ", ELEMENTS),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", [t["expected"][0] for t in tests])
