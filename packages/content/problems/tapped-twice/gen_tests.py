"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against joining every pair of taps that belong together."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(taps):
    left, rows = set(range(len(taps))), []
    while left:
        group = [left.pop()]
        for i in group:  # grows while it is read
            near = {j for j in left if taps[i][:3] == taps[j][:3] and abs(taps[i][3] - taps[j][3]) <= 60}
            group += near
            left -= near
        rows.append([*taps[group[0]][:3], min(taps[i][3] for i in group)])
    return sorted(rows, key=lambda r: (r[3], r[0], r[1], r[2]))


def case(id, hidden, taps, explanation=None):
    assert 1 <= len(taps) <= 10**5
    assert all(len(t) == 4 and min(t[:3]) >= 1 and max(t) <= 10**9 and t[3] >= 0 for t in taps), id
    got = mod.Solution().purchases([list(t) for t in taps])
    if len(taps) <= 1000: assert got == brute(taps), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "purchases", "args": [taps]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, bands, stalls, prices, span):
    return [[rng.randint(1, bands), rng.randint(1, stalls), rng.randint(1, prices), rng.randint(0, span)] for _ in range(n)]


def shuffled(rng, taps):
    rng.shuffle(taps)
    return taps


rng = random.Random(77)
B = 10**9
tests = [
    case("s1", False, [[8, 2, 450, 130], [8, 2, 450, 20], [5, 2, 450, 75], [8, 2, 900, 80], [8, 2, 450, 75], [8, 2, 450, 191]],
         "20, 75 and 130 belong together, 191 is 61 seconds after 130. Another band or another amount is always another purchase."),
    case("s2", False, [[3, 1, 200, 60], [3, 1, 200, 0], [3, 1, 200, 121], [3, 1, 200, 0]],
         "0 and 60 are exactly 60 seconds apart, which still counts, and the repeated line changes nothing. 121 is 61 seconds after 60."),
    case("s3", False, [[2, 9, 100, 50], [2, 7, 300, 50], [1, 9, 500, 50], [2, 7, 100, 50]],
         "Four different purchases at the same time, sorted by band, then by stall, then by amount."),
    case("h-one", True, [[1, 1, 1, 0]]),
    case("h-all-the-same", True, [[4, 4, 4, 4]] * 50),
    case("h-long-chain", True, shuffled(rng, [[6, 6, 250, 60 * i] for i in range(200)])),
    case("h-just-too-far", True, shuffled(rng, [[6, 6, 250, 61 * i] for i in range(200)])),
    case("h-key-mixups", True, [[1, 23, 4, 10], [12, 3, 4, 10], [1, 2, 34, 10], [1, 2, 3, 10], [2, 1, 3, 10], [3, 2, 1, 10], [1, 3, 2, 10], [1, 23, 4, 15]]),
    case("h-extremes", True, [[B, B, B, B], [B, B, B, B - 60], [B, B, B - 1, B], [B, B, B, 0], [1, B, B, B], [B, B, B, 61]]),
    case("h-late-link", True, [[1, 1, 5, 0], [1, 1, 5, 100], [1, 1, 5, 200], [1, 1, 5, 150], [1, 1, 5, 50]]),
]
for i, a in enumerate([(12, 1, 1, 1, 500), (60, 2, 2, 2, 900), (300, 4, 3, 2, 3000), (600, 30, 2, 3, 2000), (600, 40, 40, 40, 200)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, *a)))
tests.append(case("h-large-chains", True, rand(rng, 2600, 9, 2, 2, 9000)))
tests.append(case("h-large", True, rand(rng, 3100, 900, 2, 2, 9000)))
if __name__ == "__main__":
    (here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
    print(len(tests), "tests")
