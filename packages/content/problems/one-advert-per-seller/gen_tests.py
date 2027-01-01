"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against walking the remaining adverts for every page."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(sellers, size):
    left, out = list(range(len(sellers))), []
    while left:
        page, shown = [], set()
        for i in left:
            if len(page) < size and sellers[i] not in shown:
                page.append(i); shown.add(sellers[i])
        skipped = [i for i in left if i not in page]
        page += skipped[:size - len(page)]
        left = [i for i in left if i not in page]
        out.append(page)
    return out


def case(id, hidden, sellers, size, explanation=None):
    assert 1 <= len(sellers) <= 10**5 and 1 <= size <= 10**5 and all(1 <= s <= 10**9 for s in sellers), id
    got = mod.Solution().pages(list(sellers), size)
    if len(sellers) <= 500: assert got == brute(sellers, size), id
    assert sorted(i for p in got for i in p) == list(range(len(sellers))) and all(len(p) == size for p in got[:-1]), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "pages", "args": [sellers, size]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


rng = random.Random(14)
tests = [
    case("s1", False, [4, 4, 4, 9, 4, 7, 9], 3, "Page 1 shows sellers 4, 9 and 7. Page 2 shows 4 and 9 and is filled up with advert 2. Advert 4 is left for page 3."),
    case("s2", False, [1, 2, 3, 1, 2], 2, "Page 1 shows sellers 1 and 2. On page 2 advert 2 comes first, and then advert 3, as seller 1 is not on this page yet. Advert 4 is left."),
    case("s3", False, [5, 5, 5, 8], 4, "Everything fits on one page, but advert 3 stands above the skipped adverts 1 and 2."),
    case("h-single", True, [10**9], 1),
    case("h-size-one", True, [3, 3, 1, 3, 2, 1], 1),
    case("h-huge-size", True, [2, 2, 6, 2, 6, 1], 10**5),
    case("h-one-seller", True, [7] * 11, 4),
    case("h-all-different", True, rng.sample(range(1, 10**9), 12), 5),
    case("h-exact-pages", True, [1, 1, 2, 2, 3, 3, 4, 4], 4),
    case("h-others-at-the-end", True, [1] * 30 + [2, 3, 4, 5] * 3, 3),
    case("h-fill-from-several", True, [1, 1, 1, 2, 2, 2, 1, 2, 3, 1, 2], 6),
]
for i, (n, kinds, size) in enumerate([(20, 4, 3), (60, 6, 8), (200, 40, 12), (400, 15, 10), (500, 200, 7)]):
    # Small seller numbers are more frequent.
    tests.append(case(f"h-rand-{i}", True, [1 + int(kinds * rng.random() ** 2) for _ in range(n)], size))
tests.append(case("h-large-mixed", True, [1 + int(900 * rng.random() ** 3) for _ in range(5000)], 20))
tests.append(case("h-large-long-run", True, [1] * 7500 + [2 + i % 5 for i in range(7500)], 2))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
