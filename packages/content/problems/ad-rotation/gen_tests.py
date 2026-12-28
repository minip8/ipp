"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a scan over all ads."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(ops):
    score, last, out = {}, None, []
    for op in ops:
        if op:
            score[op[0]] = op[1]; out.append(None); continue
        pool = [a for a in score if a != last]
        last = min(pool, key=lambda a: (-score[a], a)) if pool else None
        if last is not None: score[last] -= 1
        out.append(-1 if last is None else last)
    return out


def case(id, hidden, ops, explanation=None):
    """An op is (adId, score) for add, or None for next."""
    o = mod.AdRotation()
    got = [o.add(*op) if op else o.next() for op in ops]
    if len(ops) <= 3000: assert got == brute(ops), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [],
         "calls": [{"method": "add", "args": list(op)} if op else {"method": "next", "args": []} for op in ops], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, p_add, spread):
    ids = rng.sample(range(1, 10**9), n)
    return [(ids[i], rng.randint(-spread, spread)) if rng.random() < p_add else None for i in range(n)]


N = None
rng = random.Random(5)
tests = [
    case("s1", False, [(1, 5), (2, 3), N, N, N], "Ad 1 has the higher score each time, but may not be shown twice in a row."),
    case("s2", False, [(7, 1), N, N, N], "With a single ad every second call has nothing to show."),
    case("s3", False, [(9, 2), (4, 2), (6, 1), N, N, N, N], "Equal scores go to the smaller id: 4, then 9. Then all three stand at 1, and 9 was just shown, so 4; then 6 beats 9 on id."),
    case("h-empty", True, [N, N, (3, 0), N]),
    case("h-add-while-resting", True, [(1, 10), N, (2, -5), N, N, N]),
    case("h-add-after-none", True, [(1, 10), N, N, (2, 50), N, N, N]),
    case("h-negative", True, [(1, -10**9), (2, -10**9)] + [N] * 6),
    case("h-ties", True, [(i, 3) for i in range(20, 0, -1)] + [N] * 70),
]
for i, (n, p, s) in enumerate([(20, 0.4, 3), (100, 0.2, 5), (500, 0.5, 50), (2000, 0.1, 10), (3000, 0.5, 10**9)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, n, p, s)))
tests.append(case("h-large", True, [(i, rng.randint(0, 3)) for i in range(1, 1501)] + [N] * 2500))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
