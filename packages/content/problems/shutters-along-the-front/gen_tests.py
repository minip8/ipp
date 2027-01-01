"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against doing every walk."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

TOP = 10**5


def primes_of(t):
    found, d = [], 2
    while d * d <= t:
        if t % d == 0: found.append(d)
        while t % d == 0: t //= d
        d += 1
    return found + ([t] if t > 1 else [])


def brute(shutters, tickets):
    row = [int(c) for c in shutters]
    for t in tickets:
        for p in primes_of(t):
            for i in range(len(row)):
                if (i + 1) % p == 0: row[i] = 1 - row[i]
    return "".join(map(str, row))


def case(id, hidden, shutters, tickets, explanation=None):
    assert 1 <= len(shutters) <= TOP and set(shutters) <= {"0", "1"}
    assert 1 <= len(tickets) <= TOP and all(1 <= t <= TOP for t in tickets)
    got = mod.Solution().afterTheDraw(shutters, list(tickets))
    if len(shutters) * len(tickets) <= 2 * 10**5: assert got == brute(shutters, tickets), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "afterTheDraw", "args": [shutters, tickets]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def row(rng, n): return "".join(rng.choice("01") for _ in range(n))


rng = random.Random(28)
many = [6] * 46000  # short to store, yet two long walks each
for t in (30, 42, 2): many.insert(rng.randrange(len(many)), t)
big_primes = [t for t in range(TOP - 3000, TOP + 1) if primes_of(t) == [t]]
tests = [
    case("s1", False, "0110010100", [12, 10], "The four walks are for 2, 3, 2 and 5, as in the table."),
    case("s2", False, "1111", [1, 9, 7], "Ticket 1 means no walk. The walk for 3, from ticket 9, closes hut 3. No hut number is a multiple of 7."),
    case("s3", False, "000000", [6], "The walk for 2 opens huts 2, 4 and 6. The walk for 3 opens hut 3 and closes hut 6 again."),
    case("h-one-hut", True, "1", [1, 2, 100000]),
    case("h-powers", True, "0" * 20, [2, 4, 8, 16, 65536]),
    case("h-drawn-twice", True, "0110100110010110", [30, 30]),
    case("h-thirty", True, "0" * 60, [30]),
    case("h-hut-number-is-large-prime", True, row(rng, 101), [101, 97, 89 * 97, 101 * 103]),
    case("h-tickets-far-above", True, row(rng, 12), [99991, 99989, 2 * 49999, 11 * 9001, 100000]),
]
for i, (n, k, top) in enumerate([(8, 5, 12), (30, 20, 40), (100, 100, 100), (400, 300, 2000), (200, 1000, TOP)]):
    tests.append(case(f"h-rand-{i}", True, row(rng, n), [rng.randint(1, top) for _ in range(k)]))
tests.append(case("h-large-primes", True, row(rng, 3000), [rng.choice(big_primes) for _ in range(500)] + [2999, 1499]))
tests.append(case("h-large-random", True, row(rng, 5000), [rng.randint(1, TOP) for _ in range(1000)]))
tests.append(case("h-large-many-walks", True, row(rng, 46000), many))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", (here / "tests.json").stat().st_size)
