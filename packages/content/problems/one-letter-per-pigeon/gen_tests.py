"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against finding all messages again after every card."""
import json, random, re, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def messages(cards):
    """All complete messages as (number of the last letter, text)."""
    line, where, before = "", [], None
    for n in sorted(cards):
        if before is not None and n != before + 1: line += " "; where.append(None)
        line += cards[n]; where.append(n); before = n
    return {(where[m.end() - 1], m.group()) for m in re.finditer(r"(?<=-)[A-Z]{2,}(?=-)", line)}


def brute(numbers, signs):
    cards, known, called, out = {}, set(), [0], []
    for n, s in zip(numbers, signs):
        cards[n] = s
        now = messages(cards)
        end, text = max(now - known, default=(0, ""))
        if end > max(called): called.append(end)
        else: text = ""
        out.append(text); known = now
    return out


def case(id, hidden, cards, explanation=None):
    numbers, signs = [n for n, _ in cards], "".join(s for _, s in cards)
    assert 1 <= len(numbers) == len(signs) <= 10**5 and all(1 <= n <= 10**15 for n in numbers)
    assert re.fullmatch("[A-Z-]+", signs) and len(set(cards)) == len(set(numbers))
    got = mod.Solution().readPost(list(numbers), signs)
    if len(numbers) <= 1000: assert got == brute(numbers, signs), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "readPost", "args": [numbers, signs]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def text(rng, n, hyphens):
    return "".join("-" if rng.random() < hyphens else rng.choice("ABCDEFGHIJKLMNOPQRSTUVWXYZ") for _ in range(n))


def rand(rng, n, start, hyphens, delay, lost=0.0, twice=0.0):
    """A text whose card i arrives at about i + (up to delay)."""
    cards = [(start + i, s) for i, s in enumerate(text(rng, n, hyphens)) if rng.random() >= lost]
    cards += [c for c in cards if rng.random() < twice]
    return [c for _, c in sorted((c[0] + rng.uniform(0, delay), c) for c in cards)]


def order(start, line, positions):
    return [(start + p, line[p]) for p in positions]


rng = random.Random(691)
tests = [
    case("s1", False, list(zip([10, 11, 13, 12, 17, 16, 15, 14, 18], "-G-OPU-M-")),
         "Card 12 is the last one missing from -GO-, and card 18 the last one missing from -UP-. The M on card 14 stands alone between two hyphens."),
    case("s2", False, order(1, "-NO-YES-SIR-", [0, 1, 2, 4, 5, 6, 7, 3, 8, 9, 10, 11]),
         "The hyphen on card 4 completes NO and YES at the same time, so only YES is called out. SIR follows with the last card."),
    case("s3", False, order(500, "-OLD-NEW-", [5, 6, 7, 4, 8, 3, 2, 1, 0, 8]),
         "NEW is called out first. OLD is completed by card 500 but has lower numbers, so it is dropped. Card 508 arrives a second time and has no effect."),
    case("h-one-card", True, [(10**15, "-")]),
    case("h-no-hyphen-before", True, order(1, "AB-CD-E", range(7))),
    case("h-gap", True, [(5, "-"), (6, "A"), (8, "B"), (9, "-"), (20, "-"), (21, "X"), (22, "Y"), (24, "-"), (7, "-")]),
    case("h-right-is-single", True, order(7, "-AB-C-DE-", [0, 1, 2, 4, 5, 3, 6, 7, 8])),
    case("h-right-is-old", True, order(40, "-AB-CD-EF-", [6, 7, 8, 9, 4, 5, 0, 1, 2, 3])),
    case("h-letter-joins", True, order(10**15 - 12, "-ABCDEFGHIJ-", [0, 11, 1, 3, 5, 7, 9, 2, 2, 8, 10, 3, 6, 5, 4, 4])),
]
for i, a in enumerate([(30, 1, 0.3, 30), (300, 10**9, 0.25, 12), (600, 7 * 10**14, 0.3, 40, 0.02, 0.1), (1000, 123, 0.15, 25, 0.01, 0.05), (900, 1, 0.5, 2000, 0.0, 0.3)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, *a)))
half = 5000
line = "-" + text(rng, half, 0) + "-" + text(rng, half, 0) + "-"
ends = [0, half + 1, 2 * half + 2]
# Almost all of the first text from left to right, and of the second from right to left.
tests.append(case("h-large", True, order(1, line, ends + list(range(1, half)) + list(range(2 * half + 1, half + 2, -1)) + [half, half + 2])))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
