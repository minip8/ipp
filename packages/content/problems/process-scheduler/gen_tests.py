"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a literal clock simulation of the rules on small inputs."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def literal(release, duration, deps):
    n = len(release)
    need = {i: {b for a, b in deps if a == i} for i in range(n)}
    done, order, t = set(), [], 0
    while len(order) < n:
        ready = [i for i in range(n) if i not in done and need[i] <= done and release[i] <= t]
        if ready:
            i = min(ready, key=lambda i: (release[i], i))
            t += duration[i]; done.add(i); order.append(i)
            continue
        future = [release[i] for i in range(n) if i not in done and need[i] <= done]
        if not future:
            return []
        t = min(future)
    return order


def case(id, hidden, release, duration, deps, explanation=None):
    got = mod.Solution().schedule(list(release), list(duration), [list(d) for d in deps])
    if len(release) <= 300:
        assert got == literal(release, duration, deps), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "schedule", "args": [release, duration, deps]}],
         "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, m, rel_hi, dur_hi, dag=True):
    perm = list(range(n)); rng.shuffle(perm)
    pos = {p: k for k, p in enumerate(perm)}
    deps = set()
    while len(deps) < m:
        x, y = rng.sample(range(n), 2)
        if dag and pos[x] < pos[y]: x, y = y, x   # the prerequisite y comes first in perm
        deps.add((x, y))
    return [rng.randint(0, rel_hi) for _ in range(n)], [rng.randint(1, dur_hi) for _ in range(n)], [list(d) for d in sorted(deps)]


rng = random.Random(89)
tests = [
    case("s1", False, [0, 0, 2, 1], [3, 1, 2, 1], [[2, 1], [3, 0]], "0 runs to 3; then 1, 3 and 2 are ready and go by release time."),
    case("s2", False, [5, 0], [1, 1], [], "Nothing depends on anything: 1 is ready at 0, then the CPU idles until 5."),
    case("s3", False, [0, 0, 0], [1, 1, 1], [[0, 1], [1, 2], [2, 0]], "A cycle: no process can ever start."),
    case("h-dependency-overrides-release", True, [0, 100], [1, 1], [[0, 1]]),
    case("h-idle-then-tie", True, [10, 10, 10], [1, 1, 1], []),
    case("h-ready-beats-earlier-blocked", True, [0, 1, 2], [5, 1, 1], [[1, 0]]),
    case("h-partial-cycle", True, [0, 0, 0, 0], [1, 1, 1, 1], [[1, 2], [2, 1]]),
    case("h-single", True, [7], [3], []),
    case("h-past-int", True, [10**9, 10**9, 10**9], [10**4, 10**4, 10**4], [[1, 0], [2, 1]]),
]
for i, (n, m, rh, dh) in enumerate([(5, 4, 10, 5), (30, 40, 50, 10), (100, 200, 1000, 50), (300, 600, 10**9, 10**4)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, n, m, rh, dh)))
r, d, deps = rand(rng, 50, 80, 100, 10)
deps.append([deps[0][1], deps[0][0]])  # reverses an edge of the DAG: a two-process cycle
tests.append(case("h-rand-cycle", True, r, d, deps))
tests.append(case("h-large", True, *rand(rng, 8000, 9000, 10**6, 100)))
chain_r = [rng.randint(0, 10**5) for _ in range(6000)]
tests.append(case("h-large-chain", True, chain_r, [1] * 6000, [[i + 1, i] for i in range(5999)]))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
