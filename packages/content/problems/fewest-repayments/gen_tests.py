"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a search over repayments (up to 8 friends) and, for tiny amounts, a breadth-first search
over every possible repayment."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def balances(n, loans):
    b = [0] * n
    for x, y, c in loans: b[x] += c; b[y] -= c
    return b


def search(b):
    """Settle the first open balance in full with somebody of the other sign, in every way."""
    b = [x for x in b if x]
    if not b: return 0
    first, rest = b[0], b[1:]
    return 1 + min(search(rest[:i] + [x + first] + rest[i + 1:]) for i, x in enumerate(rest) if x * first < 0)


def bfs(b):
    """Any amount between any two friends, in either direction."""
    most, seen, level, steps = sum(x for x in b if x > 0), {tuple(b)}, [tuple(b)], 0
    for steps in range(len(b) + 1):
        if any(not any(s) for s in level): return steps
        later = []
        for s in level:
            for i in range(len(s)):
                for j in range(len(s)):
                    if i == j: continue
                    for c in range(1, most + 1):
                        t = list(s); t[i] += c; t[j] -= c; t = tuple(t)
                        if max(map(abs, t)) <= most and t not in seen: seen.add(t); later.append(t)
        level = later
    raise AssertionError("not settled")


def solve(n, loans):
    got = mod.Solution().fewestRepayments(n, [list(l) for l in loans])
    b = balances(n, loans)
    if sum(x != 0 for x in b) <= 8: assert got == search(b), (n, loans)
    return got


def case(id, hidden, n, loans, explanation=None, want=None):
    got = solve(n, loans)
    assert want is None or got == want, id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "fewestRepayments", "args": [n, loans]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, k, most):
    return n, [[*rng.sample(range(n), 2), rng.randint(1, most)] for _ in range(k)]


def planted(rng, sizes, most, noise):
    """Groups that are even among themselves, then rounds of loans that change no balance."""
    n = sum(sizes)
    people, loans = rng.sample(range(n), n), []
    for size in sizes:
        group, people = people[:size], people[size:]
        for a, b in zip(group, group[1:]):
            loans.append([a, b, rng.randint(1, most)] if rng.random() < 0.5 else [b, a, rng.randint(1, most)])
    for _ in range(noise):
        a, b, c = rng.sample(range(n), 3); x = rng.randint(1, most)
        loans += [[a, b, x], [b, c, x], [c, a, x]]
    rng.shuffle(loans)
    return n, loans


rng = random.Random(21)
for _ in range(60):
    n, loans = rand(rng, rng.randint(2, 4), rng.randint(1, 4), 2)
    assert solve(n, loans) == bfs(balances(n, loans))
for _ in range(300): solve(*rand(rng, rng.randint(2, 7), rng.randint(0, 9), 4))

tests = [
    case("s1", False, 5, [[0, 1, 30], [1, 2, 30], [3, 4, 20], [0, 4, 10]], "Friend 2 pays 30 to friend 0, and friend 4 pays 10 to friend 0 and 20 to friend 3."),
    case("s2", False, 3, [[0, 1, 500], [1, 2, 500], [2, 0, 500]], "Everybody lent 500 and borrowed 500, so they are even already."),
    case("s3", False, 5, [[0, 1, 5], [0, 2, 3], [3, 4, 6]], "Friend 4 pays 6 to friend 3; friends 1 and 2 pay 5 and 3 to friend 0."),
    case("h-no-loans", True, 2, [], want=0),
    case("h-one-loan", True, 2, [[1, 0, 10**9]], want=1),
    case("h-back-and-forth", True, 2, [[0, 1, 7], [1, 0, 3], [1, 0, 4]], want=0),
    case("h-one-lender", True, 14, [[0, i, i] for i in range(1, 14)], want=13),
    case("h-seven-pairs", True, 14, [[2 * i, 2 * i + 1, 10 + i] for i in range(7)], want=7),
    case("h-largest-first-fails", True, 7, [[0, 1, 9], [0, 2, 1], [3, 4, 8], [5, 6, 7], [5, 4, 1]]),
    case("h-over-32-bits", True, 4, [[0, 1, 10**9]] * 5 + [[2, 3, 10**9 - 1]] * 5, want=2),
    case("h-wraps-to-zero", True, 4, [[0, 1, 2**29]] * 8 + [[2, 3, 1]], want=2),
]
for i, (n, k, most) in enumerate([(6, 8, 5), (8, 12, 6), (12, 30, 4), (14, 40, 10)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, n, k, most)))
tests += [
    case("h-groups", True, *planted(rng, [3, 4, 3, 4], 50, 30)),
    case("h-groups-large-amounts", True, *planted(rng, [4, 5, 5], 10**9, 100)),
    case("h-no-group", True, *planted(rng, [14], 10**9, 0), want=13),
    case("h-many-loans", True, *rand(rng, 14, 5000, 10**9)),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", [t["expected"][0] for t in tests])
