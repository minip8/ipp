"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against counting each book with a scan and sorting."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(loans):
    repeated = [b for i, b in enumerate(loans) if b not in loans[:i] and b in loans[i + 1:]]
    return sorted(([b, loans.count(b)] for b in repeated), key=lambda p: (-p[1], loans.index(p[0])))


def case(id, hidden, loans, explanation=None):
    assert 1 <= len(loans) <= 10**5 and all(1 <= b <= 10**9 for b in loans), id
    got = mod.Solution().repeatLoans(list(loans))
    if len(loans) <= 2000: assert got == brute(loans), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "repeatLoans", "args": [loans]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def skewed(rng, n, books):
    """Some books are borrowed far more often than others."""
    return [books[int(len(books) * rng.random() ** 3)] for _ in range(n)]


rng = random.Random(23)
ids = lambda k: rng.sample(range(1, 10**9 + 1), k)
tests = [
    case("s1", False, [31, 8, 50, 8, 31, 12, 8, 77, 77], "Book 8 was borrowed three times. Books 31 and 77 were borrowed twice each, and 31 was borrowed first."),
    case("s2", False, [5, 3, 9, 1], "Every book was borrowed once."),
    case("s3", False, [9, 2, 2, 5, 5, 9], "All three books have two loans. Their first loans are in the order 9, 2, 5."),
    case("h-one", True, [10**9]),
    case("h-pair", True, [1, 1]),
    case("h-all-same", True, [6] * 500),
    case("h-late-winner", True, [4, 4, 3, 3, 1, 2, 2, 2]),
    case("h-descending-ties", True, [b for b in range(60, 0, -1)] + [b for b in range(1, 61)]),
    case("h-staircase", True, [b for b in range(1, 41) for _ in range(b)]),
]
for i, (n, k) in enumerate([(12, 5), (60, 25), (300, 100), (1000, 30), (2000, 1200)]):
    tests.append(case(f"h-rand-{i}", True, [rng.choice(b) for b in [ids(k)] for _ in range(n)]))
tests.append(case("h-skewed", True, skewed(rng, 2000, ids(300))))
pairs = rng.sample(range(1, 10**5), 5500) * 2
rng.shuffle(pairs)
tests.append(case("h-large", True, pairs))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
