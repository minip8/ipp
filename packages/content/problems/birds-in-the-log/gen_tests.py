"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against comparing every name with the log at every word."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(names, codes, log):
    words = "".join(c.lower() if c.isalpha() else " " for c in log).split()
    lists = [n.lower().split(" ") for n in names]
    out, i = [], 0
    while i < len(words):
        fits = [(len(l), k) for k, l in enumerate(lists) if words[i:i + len(l)] == l]
        if fits:
            length, k = max(fits)
            if codes[k] not in out: out.append(codes[k])
            i += length
        else: i += 1
    return out


def case(id, hidden, names, codes, log, explanation=None):
    assert len(names) == len(codes) == len({n.lower() for n in names}) and len(log) <= 10**5, id
    assert all(n.replace(" ", "").isalpha() and n == " ".join(n.split()) and len(n) <= 60 and len(n.split()) <= 8 for n in names), id
    assert all(1 <= len(c) <= 6 for c in codes), id
    got = mod.Solution().birdsSeen(list(names), list(codes), log)
    if len(names) <= 300: assert got == brute(names, codes, log), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "birdsSeen", "args": [names, codes, log]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def mixed(rng, text):
    return "".join(c.upper() if rng.random() < 0.3 else c for c in text)


def rand(rng, vocabulary, n, longest, birds, length, separators=(" ", " ", " ", ", ", ". ", "-", " 3 ", "  ")):
    names = {}
    for _ in range(20 * n):
        if len(names) == n: break
        names[" ".join(rng.choice(vocabulary) for _ in range(rng.randint(1, longest)))] = f"B{rng.randrange(birds)}"
    keys, log = list(names), ""
    while len(log) < length:
        part = rng.choice(keys) if rng.random() < 0.5 else rng.choice(vocabulary)
        if rng.random() < 0.3: part = part.rsplit(" ", 1)[0]
        for word in part.split(): log += word + rng.choice(separators)
    return [mixed(rng, k) for k in keys], list(names.values()), mixed(rng, log)


rng = random.Random(586)
tests = [
    case("s1", False, ["owl", "barn owl", "peewit", "lapwing", "swallow"], ["OWL", "BARN", "LAPW", "LAPW", "SWAL"],
         "Two lapwings, then a Barn Owl over the barn. One peewit; the owl came back.",
         "Barn Owl is seen first, then peewit, then the owl on its own. \"lapwings\" is not the word \"lapwing\"."),
    case("s2", False, ["Red", "red necked grebe", "stint"], ["RED", "RNGR", "STNT"], "red-necked stint (not a RED necked grebe)",
         "The first \"red\" is not followed by \"necked grebe\", so only the name \"red\" fits there. \"necked\" starts no name, then comes the stint. The last three words are the grebe."),
    case("s3", False, ["coal tit", "tit"], ["COAL", "TIT"], "Nothing but titmice and coal today.", "No name occurs as whole words."),
    case("h-empty-log", True, ["tern"], ["TERN"], ""),
    case("h-no-words", True, ["tern"], ["TERN"], " 12:30 -- ?! 7"),
    case("h-last-word", True, ["tern", "little tern egg"], ["TERN", "EGG"], "tern little tern"),
    case("h-inside-words", True, ["owl", "ruff"], ["OWL", "RUFF"], "fowl owls ruffled Ruff2 2owl"),
    case("h-log-ends-in-name", True, ["great black backed gull", "great"], ["GBBG", "GRT"], "a great black backed"),
    case("h-shared-code", True, ["peewit", "green plover", "lapwing", "plover"], ["LAPW", "LAPW", "LAPW", "PLOV"], "Lapwing, green plover, peewit, plover, lapwing."),
    case("h-words-used-once", True, ["a b", "b c", "c", "c d e"], ["AB", "BC", "C", "CDE"], "a b c d a b c d e b c d e"),
    case("h-break-off-late", True, ["a", "a a a a a a a b", "b"], ["A", "LONG", "B"], "a a a a a a a a b a a a a a a b"),
    case("h-longest-not-most-letters", True, ["x y z", "x yyyyyyyyyyyy", "x y"], ["XYZ", "XY12", "XY"], "x yyyyyyyyyyyy x y x y z"),
]
short = ["a", "b", "c", "ab"]
for i, a in enumerate([(short, 6, 3, 4, 60), (short, 30, 4, 20, 400), (short[:2], 60, 8, 50, 1500), (short + ["d", "e", "tit"], 250, 5, 200, 4000)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
syllables = ["ka", "lo", "mi", "ru", "te", "no", "si", "ba"]
vocabulary = [a + b for a in syllables for b in syllables] + [a + b + "n" for a in syllables for b in syllables]
tests.append(case("h-large", True, *rand(rng, vocabulary, 4500, 3, 2500, 65000)))
tests.append(case("h-large-same-start", True, ["a " * k + "b" for k in range(1, 8)], [f"A{k}" for k in range(1, 8)], "a " * 15000 + "b"))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
