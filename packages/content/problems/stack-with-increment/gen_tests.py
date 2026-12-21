"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a naive stack that applies every increment immediately."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


class Naive:
    def __init__(self, m): self.m, self.s = m, []
    def push(self, x):
        if len(self.s) < self.m: self.s.append(x)
    def pop(self): return self.s.pop() if self.s else -1
    def increment(self, k, v):
        for i in range(min(k, len(self.s))): self.s[i] += v


def case(id, hidden, max_size, calls, explanation=None):
    obj, naive = mod.IncrementStack(max_size), Naive(max_size)
    expected = []
    for name, args in calls:
        got = getattr(obj, name)(*args)
        assert got == getattr(naive, name)(*args), (id, name)
        expected.append(got)
    t = {"id": id, "hidden": hidden, "ctorArgs": [max_size], "calls": [{"method": n, "args": a} for n, a in calls],
         "expected": expected}
    if explanation: t["explanation"] = explanation
    return t


def rand_calls(rng, n, max_size, hi):
    calls, size = [], 0
    for _ in range(n):
        r = rng.random()
        if r < 0.45:
            calls.append(("push", [rng.randint(0, hi)])); size = min(max_size, size + 1)
        elif r < 0.75:
            calls.append(("pop", [])); size = max(0, size - 1)
        else:
            calls.append(("increment", [rng.randint(1, max(1, size + 2)), rng.randint(0, hi)]))
    return calls


P = lambda x: ("push", [x]); O = ("pop", []); I = lambda k, v: ("increment", [k, v])
rng = random.Random(61)
tests = [
    case("s1", False, 3, [P(1), P(2), O, P(2), P(3), P(4), I(5, 100), I(2, 100), O, O, O, O],
         "Push 4 is ignored (full); the two increments make [201, 202, 103]."),
    case("s2", False, 2, [O, I(3, 5), P(7), I(1, 1), P(8), I(1, 10), O, O, O],
         "Increments on an empty stack do nothing; each later increment touches only the bottom element."),
    case("s3", False, 4, [P(5), P(5), I(2, 1), O, P(0), O, O],
         "The new element pushed after a pop must not inherit the old increment."),
    case("h-full-ignored", True, 1, [P(1), P(2), P(3), O, O]),
    case("h-increment-more-than-size", True, 5, [P(1), I(100000, 7), O, O]),
    case("h-repeated-debt", True, 5, [P(0), P(0), P(0), I(3, 1), I(2, 1), I(1, 1), O, O, O]),
    case("h-big-values", True, 3, [P(10**9), P(10**9), P(10**9)] + [I(3, 10**9)] * 50 + [O, O, O]),
]
for i, (n, m, hi) in enumerate([(20, 3, 10), (100, 10, 100), (1000, 50, 10**9), (2500, 1000, 10**9)]):
    tests.append(case(f"h-rand-{i}", True, m, rand_calls(rng, n, m, hi)))
big = [P(rng.randint(0, 10**9)) for _ in range(2000)] + [I(2000, 10**9)] * 1000 + [O] * 2000
tests.append(case("h-large-wide-increments", True, 100000, big))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
