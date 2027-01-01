"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a table of every word of up to five letters and its number, and against the library's
conversion for larger numbers."""
import itertools, json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

VALUE = {"O": 0, "I": 1, "A": 10, "B": 11, "C": 12, "D": 13, "E": 14, "F": 15}


def number(word):
    return sum(VALUE[c] * 16**i for i, c in enumerate(reversed(word)))


words = {number(w): "".join(w) for k in range(1, 6) for w in itertools.product(VALUE, repeat=k) if w[0] != "O"}
for n in range(1, 16**4 * 2):
    assert mod.Solution().hiddenWord(str(n)) == words.get(n, "-"), n
for n, word in words.items():
    assert mod.Solution().hiddenWord(str(n)) == word, n


def case(id, hidden, serial, explanation=None):
    assert 1 <= serial <= 10**18, id
    got = mod.Solution().hiddenWord(str(serial))
    text = f"{serial:X}".replace("0", "O").replace("1", "I")
    assert got == (text if text.isalpha() else "-"), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "hiddenWord", "args": [str(serial)]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


rng = random.Random(3)
tests = [
    case("s1", False, number("BOODD"), "721117 is B00DD in hexadecimal, which reads as BOODD."),
    case("s2", False, 1011, "1011 is 3F3 in hexadecimal, and a 3 is not a letter."),
    case("s3", False, number("ICEFIODE"), f"{number('ICEFIODE')} is 1CEF10DE in hexadecimal. Both ones read as I and the zero as O."),
    case("h-one", True, 1),
    case("h-two", True, 2),
    case("h-nine", True, 9),
    case("h-ten", True, 10),
    case("h-sixteen", True, 16),
    case("h-zeros", True, 16**14),
    case("h-over-32-bits", True, 2**32),
    case("h-sign-bit", True, number("FFFFFFFF")),
    case("h-max", True, 10**18),
    case("h-first-digit-bad", True, 2 * 16**13 + number("FACADEFACADE")),
    case("h-last-digit-bad", True, number("DEADBEEFCAFEOO") + 9),
    case("h-above-2-53", True, number("CABBAGEFACADEI".replace("G", "O"))),
]
for i, k in enumerate([6, 9, 12, 14]):
    tests.append(case(f"h-word-{i}", True, number(rng.choice("IABCDEF") + "".join(rng.choices("OIABCDEF", k=k - 1)))))
tests.append(case("h-rand", True, rng.randint(10**17, 10**18)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
for t in tests: print(t["id"], t["calls"][0]["args"][0], t["expected"][0])
