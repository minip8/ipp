"""Regenerates tests.json from the Python reference solution. It is cross-checked against p separate regressions: with
exact fractions where p is small, with floats for some gauges of the large cases."""
import json, math, random, importlib.util, pathlib
from fractions import Fraction

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def one(log, now, j, number):
    """Fits gauge j on a column of ones and the other gauges by the normal equations."""
    rows = [[1] + r[:j] + r[j + 1:] for r in log]
    q = len(rows[0])
    a = [[number(sum(r[s] * r[t] for r in rows)) for t in range(q)] + [number(sum(r[s] * l[j] for r, l in zip(rows, log)))] for s in range(q)]
    for c in range(q):
        best = max(range(c, q), key=lambda r: abs(a[r][c]))
        a[c], a[best] = a[best], a[c]
        assert a[c][c] != 0
        for r in range(c + 1, q):
            f = a[r][c] / a[c][c]
            a[r] = [x - f * y for x, y in zip(a[r], a[c])]
    w = [number(0)] * q
    for c in reversed(range(q)): w[c] = (a[c][q] - sum(a[c][k] * w[k] for k in range(c + 1, q))) / a[c][c]
    guess = lambda r: sum(x * y for x, y in zip(w, r))
    return [float(guess([1] + now[:j] + now[j + 1:])), float(sum((l[j] - guess(r)) ** 2 for l, r in zip(log, rows)))]


def case(id, hidden, log, now, explanation=None):
    n, p = len(log), len(now)
    assert 2 <= p <= 140 and p + 1 <= n <= 300 and all(len(r) == p for r in log), id
    assert all(abs(x) <= 1000 for r in log + [now] for x in r), id
    got = mod.Solution().predict([list(r) for r in log], list(now))
    small = p <= 12
    for j in range(p) if small else (0, p // 2, p - 1):
        want = one(log, now, j, Fraction if small else float)
        assert all(math.isclose(x, y, rel_tol=1e-9, abs_tol=1e-9) for x, y in zip(got[j], want)), (id, j, got[j], want)
    for j, (_, error) in enumerate(got):  # far from a gauge that the others determine
        column = [r[j] for r in log]
        assert error > 1e-5 * sum((x - sum(column) / n) ** 2 for x in column) and error > 0.01, (id, j, error)
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "predict", "args": [log, now]}],
         "expected": [[[float(f"{x:.11g}") for x in pair] for pair in got]]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, p, causes, noise, high=1000):
    """Gauges that follow a few common causes, each in its own way, plus noise."""
    ways = [[rng.uniform(-1, 1) for _ in range(causes)] for _ in range(p)]
    base = [rng.randint(-high // 3, high // 3) for _ in range(p)]
    rows = []
    for _ in range(n + 1):
        c = [rng.gauss(0, high / 6) for _ in range(causes)]
        rows.append([max(-high, min(high, round(b + sum(x * y for x, y in zip(w, c)) + rng.gauss(0, noise)))) for b, w in zip(base, ways)])
    return rows[:-1], rows[-1]


rng = random.Random(219)
A = [[1, 2], [1, 4], [3, 6], [3, 8]]
tests = [
    case("s1", False, A, [2, 10], "The two formulas are 0.4 * gauge 1 and 1 + 2 * gauge 0. For now they give 4 and 5."),
    case("s2", False, [[0, 0, 0], [2, 0, 0], [0, 2, 0], [2, 2, 2]], [1, 1, 1], "Gauge 2 is best predicted by -0.5 + 0.5 * gauge 0 + 0.5 * gauge 1. That is wrong by 0.5 in every row of the log, so the error is 1."),
    case("s3", False, [[5, 1], [-5, 1], [5, -1], [-5, -1]], [3, 700], "Neither gauge says anything about the other. The best formula is the average, which is 0, and the errors are the sums of the squares."),
    case("h-far-from-zero", True, [[990 + a % 7, -990 + a * a % 11, 900 + a * 3 % 5] for a in range(20)], [0, 0, 0]),
    case("h-fewest-rows", True, *rand(rng, 4, 3, 1, 30)),
    case("h-fewest-rows-more", True, *rand(rng, 10, 9, 2, 60)),
    case("h-close", True, *rand(rng, 40, 6, 2, 4)),
    case("h-now-far-off", True, rand(rng, 30, 5, 2, 20)[0], [1000, -1000, 1000, -1000, 1000]),
    case("h-small-numbers", True, [[rng.randint(0, 1) for _ in range(6)] for _ in range(60)], [1, 0, 1, 1, 0, 1]),
]
for i, a in enumerate([(50, 2, 1, 50), (100, 8, 3, 40), (300, 12, 3, 20), (80, 40, 5, 60)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests.append(case("h-large", True, *rand(rng, 280, 140, 6, 30, 300)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
