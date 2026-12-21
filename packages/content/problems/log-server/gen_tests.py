"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a model that keeps every log and filters on each query."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


class Model:
    def __init__(self, m): self.m, self.logs = m, []
    def _window(self):
        if not self.logs: return []
        T = self.logs[-1][0]
        return [(t, i) for t, i in self.logs if t > T - 3600]
    def recordLog(self, i, t): self.logs.append((t, i))
    def getLogs(self): return [i for _, i in self._window()[-self.m:]]
    def getLogCount(self): return len(self._window())


def case(id, hidden, m, calls, explanation=None):
    obj, model = mod.LogServer(m), Model(m)
    expected = []
    for name, args in calls:
        got = getattr(obj, name)(*args)
        if len(calls) <= 3000:
            assert got == getattr(model, name)(*args), (id, name)
        expected.append(got)
    t = {"id": id, "hidden": hidden, "ctorArgs": [m], "calls": [{"method": n, "args": a} for n, a in calls],
         "expected": expected}
    if explanation: t["explanation"] = explanation
    return t


R = lambda i, t: ("recordLog", [i, t]); G = ("getLogs", []); C = ("getLogCount", [])


def rand_calls(rng, n, gap, ids=10**6):
    t, calls = rng.randint(0, 1000), []
    for _ in range(n):
        r = rng.random()
        if r < 0.6:
            t += rng.choice([0, rng.randint(0, gap), rng.randint(0, 4000)]) if rng.random() < 0.9 else 0
            calls.append(R(rng.randint(-ids, ids), t))
        elif r < 0.8: calls.append(G)
        else: calls.append(C)
    return calls


rng = random.Random(83)
tests = [
    case("s1", False, 2, [R(1, 0), R(2, 1000), R(3, 3000), G, C, R(4, 3600), C, R(5, 7000), G, C],
         "At T = 3600 log 1 (timestamp 0) is exactly an hour old and has expired."),
    case("s2", False, 3, [G, C, R(7, 5), R(8, 5), R(9, 5), R(10, 5), G, C],
         "Nothing before the first log; equal timestamps keep their recording order."),
    case("s3", False, 5, [R(1, 100), R(2, 3699), C, R(3, 3700), C, G],
         "At T = 3700 the log at 100 is exactly 3600 seconds old: expired."),
    case("h-all-expire", True, 4, [R(1, 0), R(2, 1), R(3, 2), R(4, 100000), G, C]),
    case("h-m-one", True, 1, [R(5, 0), G, R(6, 0), G, R(7, 3599), G, C]),
    case("h-big-timestamps", True, 2, [R(1, 10**9 - 3600), R(2, 10**9 - 1), R(3, 10**9), G, C]),
    case("h-negative-ids", True, 3, [R(-1, 0), R(-2, 0), G]),
]
for i, (n, gap, m) in enumerate([(30, 500, 3), (300, 100, 10), (1200, 10, 50), (1200, 2, 120)]):
    tests.append(case(f"h-rand-{i}", True, m, rand_calls(rng, n, gap)))
burst = [R(k, k // 50) for k in range(3000)] + [C, G] + [R(-1, 10**6), C, G]
tests.append(case("h-large-burst", True, 20, burst))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
