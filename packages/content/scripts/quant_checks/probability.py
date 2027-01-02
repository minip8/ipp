"""Checks for quiz/probability: each recomputes an answer by a different route from the explanation.

Exact checks enumerate a sample space, run a recurrence or dynamic programme, or solve a linear
system with Fractions; the rest simulate with the seeded `simulate` helper.
"""

from __future__ import annotations

import itertools
import math
from collections import Counter
from fractions import Fraction
from functools import lru_cache

from . import check, simulate

# ---------------------------------------------------------------- helpers

DIE = range(1, 7)


def dice(n: int):
    """Every ordered outcome of n fair dice (each equally likely)."""
    return itertools.product(DIE, repeat=n)


def prob(event, outcomes) -> Fraction:
    """Fraction of equally likely outcomes satisfying event."""
    hits = total = 0
    for o in outcomes:
        total += 1
        hits += bool(event(o))
    return Fraction(hits, total)


def solve(a: list[list[Fraction]], b: list[Fraction]) -> list[Fraction]:
    """Exact Gauss-Jordan elimination for a square system a x = b."""
    n = len(a)
    m = [list(map(Fraction, row)) + [Fraction(rhs)] for row, rhs in zip(a, b)]
    for col in range(n):
        piv = next(r for r in range(col, n) if m[r][col] != 0)
        m[col], m[piv] = m[piv], m[col]
        p = m[col][col]
        m[col] = [x / p for x in m[col]]
        for r in range(n):
            if r != col and m[r][col] != 0:
                f = m[r][col]
                m[r] = [x - f * y for x, y in zip(m[r], m[col])]
    return [m[r][n] for r in range(n)]


def binom_pmf(n: int, k: int, p: Fraction) -> Fraction:
    return math.comb(n, k) * p**k * (1 - p) ** (n - k)


# ---------------------------------------------------------------- counting


@check("prob-counting-001")
def _():
    four = prob(lambda o: 6 in o, dice(4))
    # 24 rolls of a pair: distribution of "seen a double six yet", step by step
    none = Fraction(1)
    for _ in range(24):
        none = none * prob(lambda o: o != (6, 6), dice(2))
    assert four == Fraction(671, 1296)
    return "a" if four > 1 - none else ("b" if four < 1 - none else "c")


@check("prob-counting-002")
def _():
    n, distinct = 1, Fraction(1)
    while 1 - distinct <= Fraction(1, 2):
        distinct *= Fraction(365 - n, 365)
        n += 1
    return n


@check("prob-counting-003")
def _():
    # sum over rank multisets (as sorted rank tuples) of the number of suit choices
    hits = total = 0
    for ranks in itertools.combinations_with_replacement(range(13), 5):
        counts = Counter(ranks)
        if max(counts.values()) > 4:
            continue
        ways = math.prod(math.comb(4, c) for c in counts.values())
        total += ways
        if sorted(counts.values()) == [1, 1, 1, 2]:
            hits += ways
    assert total == math.comb(52, 5)
    return Fraction(hits, total)


def _():
    return prob(lambda p: all(p[i] != i for i in range(5)), itertools.permutations(range(5)))


@check("prob-counting-004")
def _():
    outcomes = Counter(tuple(sorted(o)) for o in dice(3))
    assert len(outcomes) == 56
    assert outcomes[(1, 2, 3)] == 6 and outcomes[(1, 1, 2)] == 3 and outcomes[(1, 1, 1)] == 1
    kinds = Counter(len(set(k)) for k in outcomes)
    assert kinds == {1: 6, 2: 30, 3: 20}


@check("prob-counting-005")
def _():
    good = total = 0
    for b_pos in itertools.combinations(range(12), 5):
        total += 1
        lead, ok = 0, True
        for i in range(12):
            lead += -1 if i in b_pos else 1
            if lead <= 0:
                ok = False
                break
        good += ok
    return Fraction(good, total)


@check("prob-counting-006")
def _():
    # dynamic programme on the number of distinct faces seen so far
    dist = {0: Fraction(1)}
    for _ in range(10):
        nxt: dict[int, Fraction] = {}
        for seen, p in dist.items():
            nxt[seen] = nxt.get(seen, 0) + p * Fraction(seen, 6)
            if seen < 6:
                nxt[seen + 1] = nxt.get(seen + 1, 0) + p * Fraction(6 - seen, 6)
        dist = nxt
    return dist[6]


@check("prob-counting-007")
def _():
    sixth = Fraction(1, 6)
    probs = {
        c: sum(binom_pmf(n, k, sixth) for k in range(need, n + 1))
        for c, n, need in (("a", 6, 1), ("b", 12, 2), ("c", 18, 3))
    }
    assert probs["a"] > probs["b"] > probs["c"]
    return max(probs, key=probs.get)


@check("prob-counting-008")
def _():
    for d in (365, 10_000, 2**32):
        n = 1
        distinct = 1.0
        while distinct > 0.5:
            distinct *= 1 - n / d
            n += 1
        approx = math.sqrt(2 * math.log(2) * d)
        assert abs(n - approx) / approx < 0.05, (d, n, approx)


# ---------------------------------------------------------------- conditional probability and Bayes


def conditional(event, given, outcomes) -> Fraction:
    hits = cond = 0
    for o in outcomes:
        if given(o):
            cond += 1
            hits += bool(event(o))
    return Fraction(hits, cond)


@check("prob-conditional-001")
def _():
    return conditional(
        lambda o: o.count("H") == 2, lambda o: "T" in o, itertools.product("HT", repeat=3)
    )


@check("prob-conditional-002")
def _():
    cards = [("R", "R"), ("B", "B"), ("R", "B")]
    faces = [(c, side) for c in cards for side in (0, 1)]  # six equally likely (card, face up)
    return conditional(lambda f: f[0][1 - f[1]] == "R", lambda f: f[0][f[1]] == "R", faces)


@check("prob-conditional-003")
def _():
    # a population of 100,000 people, counted (natural frequencies)
    sick = 100_000 // 1000
    healthy = 100_000 - sick
    true_pos = Fraction(99, 100) * sick
    false_pos = Fraction(5, 100) * healthy
    return true_pos / (true_pos + false_pos)


@check("prob-conditional-004")
def _():
    # sample space: (coin, ten tosses); weight each coin's all-heads sequence
    joint = []
    for coin in range(1000):
        p_heads = Fraction(1) if coin == 0 else Fraction(1, 2)
        joint.append(Fraction(1, 1000) * p_heads**10)
    return joint[0] / sum(joint)


@check("prob-conditional-005")
def _():
    # enumerate weather and each friend's truthfulness
    num = den = Fraction(0)
    for rain in (True, False):
        for truthful in itertools.product((True, False), repeat=3):
            w = Fraction(1, 4) if rain else Fraction(3, 4)
            for t in truthful:
                w *= Fraction(2, 3) if t else Fraction(1, 3)
            says_yes = all((rain if t else not rain) for t in truthful)
            if says_yes:
                den += w
                num += w if rain else 0
    return num / den


def poly_integral_01(coeffs: list[Fraction]) -> Fraction:
    return sum(c / (i + 1) for i, c in enumerate(coeffs))


def poly_mul(a: list[Fraction], b: list[Fraction]) -> list[Fraction]:
    out = [Fraction(0)] * (len(a) + len(b) - 1)
    for i, x in enumerate(a):
        for j, y in enumerate(b):
            out[i + j] += x * y
    return out


def poly_pow(a: list[Fraction], n: int) -> list[Fraction]:
    out = [Fraction(1)]
    for _ in range(n):
        out = poly_mul(out, a)
    return out


@check("prob-conditional-006")
def _():
    p = [Fraction(0), Fraction(1)]
    q = [Fraction(1), Fraction(-1)]
    # the likelihood of one particular sequence with 7 heads and 3 tails, times the uniform prior
    like = poly_mul(poly_pow(p, 7), poly_pow(q, 3))
    return poly_integral_01(poly_mul(like, p)) / poly_integral_01(like)


@check("prob-conditional-007")
def _():
    fams = list(itertools.product("BG", repeat=2))
    assert conditional(lambda f: f == ("B", "B"), lambda f: "B" in f, fams) == Fraction(1, 3)
    # meet a random child: sample space (family, which child)
    meets = [(f, i) for f in fams for i in (0, 1)]
    assert conditional(lambda m: m[0] == ("B", "B"), lambda m: m[0][m[1]] == "B", meets) == Fraction(1, 2)


@check("prob-conditional-008")
def _():
    # (a) knowing host: weight (prize, host's door) given we picked door 1
    def host_knows(prize):
        options = [d for d in (2, 3) if d != prize]
        return {d: Fraction(1, len(options)) for d in options}

    def host_random(prize):
        return {2: Fraction(1, 2), 3: Fraction(1, 2)}

    def p_switch_wins(host):
        num = den = Fraction(0)
        for prize in (1, 2, 3):
            w = Fraction(1, 3) * host(prize).get(3, 0)
            if prize == 3:  # door 3 opened and showed the prize: not our observation
                continue
            den += w
            num += w if prize == 2 else 0
        return num / den

    assert p_switch_wins(host_knows) == Fraction(2, 3)
    assert p_switch_wins(host_random) == Fraction(1, 2)


@check("prob-conditional-009")
def _():
    a = [(18, 20), (48, 80)]
    b = [(68, 80), (11, 20)]
    for (ra, na), (rb, nb) in zip(a, b):
        assert Fraction(ra, na) > Fraction(rb, nb)
    assert sum(r for r, _ in a) == 66 and sum(n for _, n in a) == 100
    assert sum(r for r, _ in b) == 79 and sum(n for _, n in b) == 100


def independent_events(a, b, outcomes) -> bool:
    outcomes = list(outcomes)
    pa = prob(a, outcomes)
    pb = prob(b, outcomes)
    return prob(lambda o: a(o) and b(o), outcomes) == pa * pb


def independent_variables(x, y, outcomes) -> bool:
    outcomes = list(outcomes)
    xs = {x(o) for o in outcomes}
    ys = {y(o) for o in outcomes}
    return all(
        independent_events(lambda o, u=u: x(o) == u, lambda o, v=v: y(o) == v, outcomes)
        for u in xs
        for v in ys
    )


@check("prob-conditional-010")
def _():
    two = list(dice(2))
    first_even = lambda o: o[0] % 2 == 0  # noqa: E731
    picked = set()
    if independent_events(first_even, lambda o: sum(o) == 7, two):
        picked.add("a")
    if independent_events(first_even, lambda o: sum(o) == 8, two):
        picked.add("b")
    if independent_events(first_even, lambda o: sum(o) % 2 == 0, two):
        picked.add("c")
    if independent_events(lambda o: max(o) == 6, lambda o: min(o) == 1, two):
        picked.add("d")
    if independent_variables(lambda o: o[0] + o[1], lambda o: o[0] * o[1], two):
        picked.add("e")
    ev = [first_even, lambda o: o[1] % 2 == 0, lambda o: sum(o) % 2 == 0]
    mutual = prob(lambda o: all(e(o) for e in ev), two) == math.prod(prob(e, two) for e in ev)
    pairwise = all(independent_events(ev[i], ev[j], two) for i, j in ((0, 1), (0, 2), (1, 2)))
    assert pairwise
    if mutual:
        picked.add("f")
    return picked


@check("prob-conditional-011")
def _():
    # any distribution with disjoint A, B of these probabilities: P(A and B) = 0 != 0.12
    pa, pb = Fraction(3, 10), Fraction(4, 10)
    return "a" if pa * pb == 0 else "b"


# ---------------------------------------------------------------- expectation and linearity


@check("prob-expectation-001")
def _():
    outcomes = list(dice(2))
    return Fraction(sum(max(o) for o in outcomes), len(outcomes))


@check("prob-expectation-002")
def _():
    # exact distribution of the number of fixed points of a random permutation of 100,
    # via derangement numbers: P(k fixed) = C(n, k) D(n - k) / n!
    n = 100
    der = [1, 0]
    for m in range(2, n + 1):
        der.append((m - 1) * (der[m - 1] + der[m - 2]))
    total = sum(math.comb(n, k) * der[n - k] for k in range(n + 1))
    assert total == math.factorial(n)
    mean = Fraction(sum(k * math.comb(n, k) * der[n - k] for k in range(n + 1)), total)
    return mean


@check("prob-expectation-003")
def _():
    # first-step equations E[s] = 1 + (s/6) E[s] + ((6-s)/6) E[s+1], E[6] = 0, solved as a system
    n = 7
    a = [[Fraction(0)] * n for _ in range(n)]
    b = [Fraction(0)] * n
    for s in range(n):
        a[s][s] = Fraction(1)
        if s == 6:
            continue
        a[s][s] -= Fraction(s, 6)
        a[s][s + 1] -= Fraction(6 - s, 6)
        b[s] = Fraction(1)
    return solve(a, b)[0]


@check("prob-expectation-004")
def _():
    @lru_cache(maxsize=None)
    def changes(r: int, b: int, last: str) -> Fraction:
        """Expected colour changes still to come, with r red and b black left after a `last` card."""
        if r + b == 0:
            return Fraction(0)
        out = Fraction(0)
        if r:
            out += Fraction(r, r + b) * ((last == "B") + changes(r - 1, b, "R"))
        if b:
            out += Fraction(b, r + b) * ((last == "R") + changes(r, b - 1, "B"))
        return out

    return Fraction(26, 52) * changes(25, 26, "R") + Fraction(26, 52) * changes(26, 25, "B")


def _():
    # P(first ace at position k) by drawing non-aces one at a time
    mean = Fraction(0)
    no_ace_yet = Fraction(1)
    for k in range(1, 50):
        left = 52 - (k - 1)
        mean += k * no_ace_yet * Fraction(4, left)
        no_ace_yet *= Fraction(left - 4, left)
    assert no_ace_yet == 0
    return mean


@check("prob-expectation-005")
def _():
    total = Fraction(0)
    for k in range(1, 400):
        total += Fraction(min(2**k, 2**20), 2**k)
    return float(total)


@check("prob-expectation-006")
def _():
    pairs = math.comb(30, 2)
    assert Fraction(pairs, 365) == Fraction(435, 365)
    distinct = math.prod(Fraction(365 - i, 365) for i in range(30))
    assert abs(float(1 - distinct) - 0.706) < 0.001


@check("prob-expectation-007")
def _():
    def trial(rng):
        s, n = 0.0, 0
        while s <= 1:
            s += rng.random()
            n += 1
        return n

    sim = simulate(trial)
    assert abs(sim.mean - math.e) < 4 * sim.stderr, sim


@check("prob-expectation-008")
def _():
    import random

    rng = random.Random(7)
    statements = {
        "a": lambda E: E(lambda x, y: x + y) == E(lambda x, y: x) + E(lambda x, y: y),
        "b": lambda E: E(lambda x, y: x * y) == E(lambda x, y: x) * E(lambda x, y: y),
        "c": lambda E: E(lambda x, y: Fraction(1, x)) == 1 / E(lambda x, y: x),
        "d": lambda E: E(lambda x, y: max(x, y)) >= max(E(lambda x, y: x), E(lambda x, y: y)),
        "e": lambda E: E(lambda x, y: x * x) >= E(lambda x, y: x) ** 2,
        "f": lambda E: E(lambda x, y: x - y) <= 0 or E(lambda x, y: Fraction(x > y)) > Fraction(1, 2),
    }
    violated = set()
    for _ in range(3000):
        support = [(rng.randint(1, 6), rng.randint(1, 6)) for _ in range(rng.randint(1, 4))]
        weights = [rng.randint(1, 5) for _ in support]
        tot = sum(weights)

        def E(f, support=support, weights=weights, tot=tot):
            return sum(Fraction(w, tot) * f(x, y) for (x, y), w in zip(support, weights))

        for k, st in statements.items():
            if not st(E):
                violated.add(k)
    return set(statements) - violated


# ---------------------------------------------------------------- discrete distributions


def _():
    return prob(lambda o: o.count("H") == 5, itertools.product("HT", repeat=10))


@check("prob-discrete-001")
def _():
    # Poisson process as a fine binomial limit: n slots, each with probability 2/n of a call
    exact = 1 - sum(math.exp(-2) * 2**k / math.factorial(k) for k in range(2))
    n = 2_000_000
    p = 2 / n
    binom = 1 - (1 - p) ** n - n * p * (1 - p) ** (n - 1)
    assert abs(binom - exact) < 1e-5
    return exact


@check("prob-discrete-002")
def _():
    exact = Fraction(math.comb(100, 50), 2**100)
    options = {"a": 0.5, "b": 0.25, "c": 0.08, "d": 0.01}
    return min(options, key=lambda k: abs(options[k] - float(exact)))


def _():
    hits = Fraction(0)
    for o in itertools.product((0, 1), repeat=5):
        w = math.prod(Fraction(1, 3) if t else Fraction(2, 3) for t in o)
        if sum(o) % 2 == 0:
            hits += w
    return hits


@check("prob-discrete-003")
def _():
    @lru_cache(maxsize=None)
    def win(a: int, b: int) -> Fraction:
        """P(A takes the series) when A needs a more wins and B needs b more."""
        if a == 0:
            return Fraction(1)
        if b == 0:
            return Fraction(0)
        return Fraction(3, 5) * win(a - 1, b) + Fraction(2, 5) * win(a, b - 1)

    return win(4, 4)


@check("prob-discrete-004")
def _():
    return Fraction(sum(math.comb(400, k) for k in range(220, 401)), 2**400)


@check("prob-discrete-005")
def _():
    def trial(rng):
        while True:  # rejection: rerun histories in which a 5 came before the first 6
            n = 0
            while True:
                n += 1
                r = rng.randint(1, 6)
                if r == 6:
                    return n
                if r == 5:
                    break

    return simulate(trial, n=300_000)


@check("prob-discrete-006")
def _():
    def pois(lam, k):
        return math.exp(-lam) * lam**k / math.factorial(k)

    for b in range(8):
        for n in range(8):
            joint = pois(10, b + n) * math.comb(b + n, b) * 0.3**b * 0.7**n
            assert math.isclose(joint, pois(3, b) * pois(7, n), rel_tol=1e-12)


@check("prob-discrete-007")
def _():
    for p in (Fraction(1, 10), Fraction(1, 2), Fraction(5, 7)):
        ht, th = p * (1 - p), (1 - p) * p
        assert ht == th
        accept = ht + th
        assert 2 / accept == 1 / (p * (1 - p))  # two tosses per geometric attempt
    assert abs(1 / (0.1 * 0.9) - 11.1) < 0.02

    def trial(rng):
        tosses = 0
        while True:
            a, b = rng.random() < 0.1, rng.random() < 0.1
            tosses += 2
            if a != b:
                return tosses

    sim = simulate(trial, n=50_000)
    assert abs(sim.mean - 1 / 0.09) < 4 * sim.stderr


# ---------------------------------------------------------------- continuous and geometric


@check("prob-continuous-001")
def _():
    return simulate(lambda r: abs(r.random() - r.random()))


@check("prob-continuous-002")
def _():
    return simulate(lambda r: abs(r.uniform(0, 60) - r.uniform(0, 60)) <= 15)


@check("prob-continuous-003")
def _():
    def trial(r):
        a, b = r.random(), r.random()
        return a * a - 4 * b >= 0

    return simulate(trial, n=600_000)


@check("prob-continuous-004")
def _():
    def trial(r):
        x, y = sorted((r.random(), r.random()))
        pieces = (x, y - x, 1 - y)
        a, b, c = sorted(pieces)
        return a + b > c

    return simulate(trial)


@check("prob-continuous-005")
def _():
    def trial(r):
        a, b = r.expovariate(1.0), r.expovariate(1.0)
        start = min(a, b)
        me = start + r.expovariate(1.0)
        return me > max(a, b)

    return simulate(trial)


@check("prob-continuous-006")
def _():
    def frac_below(q):
        def trial(r):
            x, y = r.expovariate(3.0), r.expovariate(3.0)
            return x / (x + y) <= q

        return simulate(trial, n=100_000)

    candidates = {
        "a": lambda q: q,  # uniform
        "b": lambda q: 3 * q**2 - 2 * q**3,  # Beta(2, 2)
        "c": lambda q: 2 / math.pi * math.asin(math.sqrt(q)),  # Beta(1/2, 1/2)
    }
    fits = set(candidates)
    for q in (0.1, 0.25, 0.4):
        sim = frac_below(q)
        fits = {k for k in fits if abs(sim.mean - candidates[k](q)) < 4 * sim.stderr}
    assert len(fits) == 1, fits
    return fits.pop()


@check("prob-continuous-007")
def _():
    import random

    def method_a(r):
        rad, th = r.random(), 2 * math.pi * r.random()
        return rad * math.cos(th), rad * math.sin(th)

    def method_b(r):
        rad, th = math.sqrt(r.random()), 2 * math.pi * r.random()
        return rad * math.cos(th), rad * math.sin(th)

    def method_c(r):
        while True:
            x, y = r.uniform(-1, 1), r.uniform(-1, 1)
            if x * x + y * y <= 1:
                return x, y

    def method_d(r):
        rad, th = max(r.random(), r.random()), 2 * math.pi * r.random()
        return rad * math.cos(th), rad * math.sin(th)

    def method_e(r):
        x = r.uniform(-1, 1)
        h = math.sqrt(1 - x * x)
        return x, r.uniform(-h, h)

    # targets for a uniform point: P(r <= 1/2) = 1/4, P(x > 0.8) = segment area / pi
    t = math.acos(0.8)
    seg = (2 * t - math.sin(2 * t)) / 2 / math.pi
    tests = [(lambda p: p[0] ** 2 + p[1] ** 2 <= 0.25, 0.25), (lambda p: p[0] > 0.8, seg)]
    good = set()
    n = 100_000
    for name, method in zip("abcde", (method_a, method_b, method_c, method_d, method_e)):
        ok = True
        for test, target in tests:
            rng = random.Random(11)
            hits = sum(test(method(rng)) for _ in range(n))
            se = math.sqrt(target * (1 - target) / n)
            ok &= abs(hits / n - target) < 4 * se
        if ok:
            good.add(name)
    return good


@check("prob-continuous-008")
def _():
    import random

    rng = random.Random(5)
    t, buses = 0.0, []
    while t < 2_000_000:
        t += rng.expovariate(1 / 10)
        buses.append(t)
    import bisect

    waits, gaps = [], []
    for _ in range(100_000):
        u = rng.uniform(1000, 1_999_000)
        i = bisect.bisect_right(buses, u)
        waits.append(buses[i] - u)
        gaps.append(buses[i] - buses[i - 1])
    assert abs(sum(waits) / len(waits) - 10) < 0.2
    assert abs(sum(gaps) / len(gaps) - 20) < 0.3


@check("prob-continuous-009")
def _():
    import random

    rng = random.Random(9)
    n = 200_000
    side = math.sqrt(3)

    def endpoints():
        a, b = rng.uniform(0, 2 * math.pi), rng.uniform(0, 2 * math.pi)
        return 2 * abs(math.sin((a - b) / 2))

    def radius():
        d = rng.random()
        return 2 * math.sqrt(1 - d * d)

    def midpoint():
        while True:
            x, y = rng.uniform(-1, 1), rng.uniform(-1, 1)
            if x * x + y * y <= 1:
                return 2 * math.sqrt(1 - x * x - y * y)

    for gen, target in ((endpoints, 1 / 3), (radius, 1 / 2), (midpoint, 1 / 4)):
        p = sum(gen() > side for _ in range(n)) / n
        assert abs(p - target) < 0.005, (gen.__name__, p)


@check("prob-continuous-010")
def _():
    def trial(r):
        return -math.log(1 - r.random()) / 2.0 <= 0.5

    sim = simulate(trial, n=100_000)
    assert abs(sim.mean - (1 - math.exp(-1))) < 4 * sim.stderr


# ---------------------------------------------------------------- variance, covariance, correlation


def moments(pmf: dict) -> tuple[Fraction, Fraction]:
    """Mean and variance of a pmf {value: probability}."""
    mean = sum(p * x for x, p in pmf.items())
    return mean, sum(p * (x - mean) ** 2 for x, p in pmf.items())


def convolve(a: dict, b: dict) -> dict:
    out: dict = {}
    for x, p in a.items():
        for y, q in b.items():
            out[x + y] = out.get(x + y, 0) + p * q
    return out


DIE_PMF = {k: Fraction(1, 6) for k in DIE}


@check("prob-variance-001")
def _():
    return moments(DIE_PMF)[1]


@check("prob-variance-002")
def _():
    # X, Y independent fair +-1 (variance 1 each): enumerate
    pmf = convolve({1: Fraction(1, 2), -1: Fraction(1, 2)}, {-1: Fraction(1, 2), 1: Fraction(1, 2)})
    var = moments(pmf)[1]
    return {Fraction(0): "a", Fraction(1): "b", Fraction(2): "d"}[var]


@check("prob-variance-003")
def _():
    outcomes = list(dice(2))
    n = len(outcomes)
    ex = Fraction(sum(o[0] for o in outcomes), n)
    es = Fraction(sum(sum(o) for o in outcomes), n)
    cov = Fraction(sum((o[0] - ex) * (sum(o) - es) for o in outcomes), n)
    vx = Fraction(sum((o[0] - ex) ** 2 for o in outcomes), n)
    vs = Fraction(sum((sum(o) - es) ** 2 for o in outcomes), n)
    corr_sq = cov * cov / (vx * vs)  # exact square of the correlation, with dice
    # and with a lopsided two-point distribution, to show it does not depend on the distribution
    pts = {0: Fraction(9, 10), 10: Fraction(1, 10)}
    pairs = {(x, y): p * q for x, p in pts.items() for y, q in pts.items()}
    ex2 = sum(w * x for (x, _), w in pairs.items())
    es2 = sum(w * (x + y) for (x, y), w in pairs.items())
    cov2 = sum(w * (x - ex2) * (x + y - es2) for (x, y), w in pairs.items())
    vx2 = sum(w * (x - ex2) ** 2 for (x, _), w in pairs.items())
    vs2 = sum(w * (x + y - es2) ** 2 for (x, y), w in pairs.items())
    assert corr_sq == cov2 * cov2 / (vx2 * vs2) and cov > 0
    return {Fraction(1, 4): "a", Fraction(1, 2): "b", Fraction(1): "c"}[corr_sq]


@check("prob-variance-004")
def _():
    total = math.comb(52, 13)
    pmf = {k: Fraction(math.comb(13, k) * math.comb(39, 13 - k), total) for k in range(14)}
    assert sum(pmf.values()) == 1
    return moments(pmf)[1]


@check("prob-variance-005")
def _():
    s_pmf: dict = {}
    sum_n = {0: Fraction(1)}
    for n in DIE:
        sum_n = convolve(sum_n, DIE_PMF)  # distribution of the sum of n dice
        for s, p in sum_n.items():
            s_pmf[s] = s_pmf.get(s, 0) + Fraction(1, 6) * p
    return moments(s_pmf)[1]


def psd3(a: Fraction, b: Fraction, c: Fraction) -> bool:
    """Is [[1,a,b],[a,1,c],[b,c,1]] positive semidefinite? (all principal minors >= 0)"""
    minors = [1 - a * a, 1 - b * b, 1 - c * c, 1 + 2 * a * b * c - a * a - b * b - c * c]
    return all(m >= 0 for m in minors)


@check("prob-variance-006")
def _():
    grid = [Fraction(k, 1000) for k in range(-1000, 1001)]
    return min(r for r in grid if psd3(r, r, r))


@check("prob-variance-007")
def _():
    rho = 0.5
    s = math.sqrt(1 - rho * rho)

    def trial(r):
        x, z = r.gauss(0, 1), r.gauss(0, 1)
        return x > 0 and rho * x + s * z > 0

    return simulate(trial)


@check("prob-variance-008")
def _():
    picked = set()
    # a: X uniform on {-1,0,1}, Y = X^2 is a counterexample
    xs = [-1, 0, 1]
    cov = Fraction(sum(x * x * x for x in xs), 3) - Fraction(sum(xs), 3) * Fraction(sum(x * x for x in xs), 3)
    assert cov == 0  # uncorrelated, yet Y is a function of X: a is false
    picked.add("b")  # independence => E[XY] = E[X]E[Y]; checked on dice
    outcomes = list(dice(2))
    assert Fraction(sum(a * b for a, b in outcomes), 36) == Fraction(7, 2) ** 2
    # c: exact on a lopsided joint distribution
    joint = {(1, 2): Fraction(1, 5), (2, 7): Fraction(2, 5), (4, 3): Fraction(2, 5)}

    def corr(f, g):
        ef = sum(p * f(*k) for k, p in joint.items())
        eg = sum(p * g(*k) for k, p in joint.items())
        c = sum(p * (f(*k) - ef) * (g(*k) - eg) for k, p in joint.items())
        vf = sum(p * (f(*k) - ef) ** 2 for k, p in joint.items())
        vg = sum(p * (g(*k) - eg) ** 2 for k, p in joint.items())
        return c * c / (vf * vg), c > 0  # squared correlation and its sign, exact

    if corr(lambda x, y: 2 * x + 3, lambda x, y: 5 * y - 1) == corr(lambda x, y: x, lambda x, y: y):
        picked.add("c")
    # d, e: smallest feasible Corr(X, Z) given the other two, from positive semidefiniteness
    grid = [Fraction(k, 1000) for k in range(-1000, 1001)]
    for key, r in (("d", Fraction(9, 10)), ("e", Fraction(1, 2))):
        lo = min(c for c in grid if psd3(r, r, c))
        if lo > 0:
            picked.add(key)
    # f: X normal, Y = S X with a random sign: uncorrelated, |X| = |Y|
    import random

    rng = random.Random(3)
    pairs = [(x, x * rng.choice((-1, 1))) for x in (rng.gauss(0, 1) for _ in range(100_000))]
    c = sum(x * y for x, y in pairs) / len(pairs)
    assert abs(c) < 0.02 and all(abs(x) == abs(y) for x, y in pairs)
    return picked


@check("prob-variance-009")
def _():
    xs = {-1: Fraction(1, 3), 0: Fraction(1, 3), 1: Fraction(1, 3)}
    exy = sum(p * x * x * x for x, p in xs.items())
    ex = sum(p * x for x, p in xs.items())
    ey = sum(p * x * x for x, p in xs.items())
    assert exy - ex * ey == 0
    assert ey == Fraction(2, 3)  # P(Y = 0) = 1/3, but P(Y = 0 | X = 0) = 1


@check("prob-variance-010")
def _():
    sigma2, rho = Fraction(1), Fraction(3, 10)
    for n in (1, 2, 10, 1000):
        cov = [[sigma2 if i == j else rho * sigma2 for j in range(n)] for i in range(n)] if n <= 10 else None
        formula = sigma2 / n + (1 - Fraction(1, n)) * rho * sigma2
        if cov is not None:
            assert sum(sum(row) for row in cov) / n**2 == formula
    assert abs(math.sqrt(0.3) - 0.55) < 0.01


# ---------------------------------------------------------------- symmetry and order statistics


@check("prob-symmetry-001")
def _():
    return simulate(lambda r: sorted(r.random() for _ in range(4))[1])


@check("prob-symmetry-002")
def _():
    n = 100

    @lru_cache(maxsize=None)
    def ok(i: int) -> Fraction:
        """P(last passenger gets their seat) when passenger i must choose among seat 1 and seats i+1..n."""
        free = 1 + (n - i)
        total = Fraction(1, free)  # picks seat 1: everyone after is seated correctly
        for j in range(i + 1, n):  # picks seat j: passenger j becomes the chooser
            total += Fraction(1, free) * ok(j)
        return total  # picking seat n contributes 0

    # passenger 1 chooses among all n seats, the same situation as ok(1)
    assert ok(1) == Fraction(1, 2)

    def trial(r, seats=10):
        free = set(range(seats))
        free.remove(r.choice(sorted(free)))  # passenger 0 has lost the pass
        for p in range(1, seats - 1):
            free.remove(p if p in free else r.choice(sorted(free)))
        return seats - 1 in free

    sim = simulate(trial, n=50_000)
    assert abs(sim.mean - 0.5) < 4 * sim.stderr


@check("prob-symmetry-003")
def _():
    @lru_cache(maxsize=None)
    def p(aces: int, kings: int, others: int) -> Fraction:
        """P(all remaining aces come out before any king), drawing one card at a time."""
        if aces == 0:
            return Fraction(1)
        total = aces + kings + others
        out = Fraction(aces, total) * p(aces - 1, kings, others)
        if others:
            out += Fraction(others, total) * p(aces, kings, others - 1)
        return out  # drawing a king first fails

    return p(4, 4, 44)


@check("prob-symmetry-004")
def _():
    # count orderings: first k-1 cards non-aces, card k one of the other three aces, card k+1 the ace of spades
    good = 0
    for k in range(1, 50):
        good += math.perm(48, k - 1) * 3 * math.factorial(52 - k - 1)
    return Fraction(good, math.factorial(52))


@check("prob-symmetry-005")
def _():
    def trial(r):
        xs = [r.random() for _ in range(3)]
        return max(xs) - min(xs) <= 1 / 3

    return simulate(trial, n=300_000)


@check("prob-symmetry-006")
def _():
    outcomes = list(dice(2))
    e_min = Fraction(sum(min(o) for o in outcomes), 36)
    e_diff = Fraction(sum(abs(o[0] - o[1]) for o in outcomes), 36)
    assert e_min == Fraction(91, 36) and e_diff == Fraction(70, 36)
    return "a" if e_min > e_diff else ("b" if e_diff > e_min else "c")


@check("prob-symmetry-007")
def _():
    half = Fraction(1, 2)
    alice = {k: binom_pmf(11, k, half) for k in range(12)}
    bob = {k: binom_pmf(10, k, half) for k in range(11)}
    assert sum(pa * pb for a, pa in alice.items() for b, pb in bob.items() if a > b) == half


@check("prob-symmetry-008")
def _():
    n = 7
    total = Fraction(0)
    perms = list(itertools.permutations(range(n)))
    for p in perms:
        best = -1
        for x in p:
            if x > best:
                total += 1
                best = x
    assert total / len(perms) == sum(Fraction(1, k) for k in range(1, n + 1))
    h1000 = sum(1 / k for k in range(1, 1001))
    assert abs(h1000 - 7.485) < 0.01


# ---------------------------------------------------------------- first-step analysis and Markov chains


def pattern_states(patterns: list[str]) -> list[str]:
    """Every string shorter than the longest pattern that does not contain a pattern: the chain's states."""
    k = max(map(len, patterns))
    states = []
    for n in range(k):
        for s in itertools.product("HT", repeat=n):
            states.append("".join(s))
    return states


def step(state: str, toss: str, patterns: list[str]) -> str:
    """Append a toss; return the finished pattern, or the state to carry (the last k-1 tosses)."""
    s = state + toss
    for p in patterns:
        if s.endswith(p):
            return "!" + p
    k = max(map(len, patterns))
    return s[-(k - 1):] if k > 1 else ""


def expected_wait(pattern: str) -> Fraction:
    states = pattern_states([pattern])
    idx = {s: i for i, s in enumerate(states)}
    a = [[Fraction(0)] * len(states) for _ in states]
    b = [Fraction(1)] * len(states)
    for s, i in idx.items():
        a[i][i] += 1
        for t in "HT":
            nxt = step(s, t, [pattern])
            if not nxt.startswith("!"):
                a[i][idx[nxt]] -= Fraction(1, 2)
    return solve(a, b)[idx[""]]


def race(first: str, second: str) -> Fraction:
    """P(`first` appears before `second`) for fair tosses."""
    pats = [first, second]
    states = pattern_states(pats)
    idx = {s: i for i, s in enumerate(states)}
    a = [[Fraction(0)] * len(states) for _ in states]
    b = [Fraction(0)] * len(states)
    for s, i in idx.items():
        a[i][i] += 1
        for t in "HT":
            nxt = step(s, t, pats)
            if nxt == "!" + first:
                b[i] += Fraction(1, 2)
            elif not nxt.startswith("!"):
                a[i][idx[nxt]] -= Fraction(1, 2)
    return solve(a, b)[idx[""]]


@check("prob-first-step-001")
def _():
    def trial(r):
        t = 0
        while True:
            c = r.randrange(3)
            if c == 0:
                return t + 3
            t += c  # 1 or 2 hours, back at the start

    return simulate(trial, n=400_000)


@check("prob-first-step-002")
def _():
    return expected_wait("HTH")


@check("prob-first-step-003")
def _():
    hh, ht = expected_wait("HH"), expected_wait("HT")
    assert (hh, ht) == (6, 4)
    return "a" if hh > ht else ("b" if ht > hh else "c")


@check("prob-first-step-004")
def _():
    # states: your lead -1, 0, +1 (absorbing at -2, +2)
    p, q = Fraction(2, 5), Fraction(3, 5)
    leads = [-1, 0, 1]
    idx = {d: i for i, d in enumerate(leads)}
    a = [[Fraction(0)] * 3 for _ in leads]
    b = [Fraction(0)] * 3
    for d in leads:
        i = idx[d]
        a[i][i] += 1
        for move, w in ((1, p), (-1, q)):
            nd = d + move
            if nd == 2:
                b[i] += w
            elif nd != -2:
                a[i][idx[nd]] -= w
    return solve(a, b)[idx[0]]


@check("prob-first-step-005")
def _():
    corners = list(itertools.product((0, 1), repeat=3))
    idx = {c: i for i, c in enumerate(corners)}
    target = (1, 1, 1)
    a = [[Fraction(0)] * 8 for _ in corners]
    b = [Fraction(0)] * 8
    for c in corners:
        i = idx[c]
        a[i][i] = Fraction(1)
        if c == target:
            continue
        b[i] = Fraction(1)
        for axis in range(3):
            nb = list(c)
            nb[axis] ^= 1
            a[i][idx[tuple(nb)]] -= Fraction(1, 3)
    return solve(a, b)[idx[(0, 0, 0)]]


@check("prob-first-step-006")
def _():
    dist = [Fraction(1), Fraction(0), Fraction(0), Fraction(0)]
    for _ in range(7):
        dist = [sum(dist[j] * Fraction(1, 3) for j in range(4) if j != i) for i in range(4)]
    return dist[0]


@check("prob-first-step-007")
def _():
    return race("THH", "HHH")


@check("prob-first-step-008")
def _():
    def overlap_formula(p):
        return sum(2**j for j in range(1, len(p) + 1) if p[:j] == p[-j:])

    for p in ("HHT", "HTH", "HHH", "THH", "HTHH", "HHTT"):
        assert expected_wait(p) == overlap_formula(p), p
    assert (expected_wait("HHT"), expected_wait("HTH"), expected_wait("HHH")) == (8, 10, 14)


# ---------------------------------------------------------------- random walks and martingales


def tridiagonal_walk(n: int, p: Fraction, step_cost: Fraction, top_value: Fraction) -> list[Fraction]:
    """Solve x_k = c + p x_{k+1} + (1-p) x_{k-1} for 0 < k < n, x_0 = 0, x_n = top_value (Thomas algorithm)."""
    q = 1 - p
    m = n - 1  # unknowns x_1 .. x_{n-1}: -q x_{k-1} + x_k - p x_{k+1} = c
    lower = [-q] * m
    diag = [Fraction(1)] * m
    upper = [-p] * m
    rhs = [step_cost] * m
    rhs[-1] += p * top_value
    for i in range(1, m):
        w = lower[i] / diag[i - 1]
        diag[i] -= w * upper[i - 1]
        rhs[i] -= w * rhs[i - 1]
    x = [Fraction(0)] * m
    x[-1] = rhs[-1] / diag[-1]
    for i in range(m - 2, -1, -1):
        x[i] = (rhs[i] - upper[i] * x[i + 1]) / diag[i]
    return [Fraction(0)] + x + [top_value]


@check("prob-random-walks-001")
def _():
    for n in (2, 5, 13):
        win = tridiagonal_walk(n, Fraction(1, 2), Fraction(0), Fraction(1))
        assert win == [Fraction(k, n) for k in range(n + 1)]


@check("prob-random-walks-002")
def _():
    return tridiagonal_walk(100, Fraction(1, 2), Fraction(1), Fraction(0))[30]


@check("prob-random-walks-003")
def _():
    return tridiagonal_walk(10, Fraction(2, 5), Fraction(0), Fraction(1))[5]


@check("prob-random-walks-004")
def _():
    # P(T > k) by evolving the walk with an absorbing barrier at +1; the partial tail sums
    # E[min(T, k)] grow like sqrt(k) without bound, while P(T > k) -> 0.
    offset = 3000
    dist = [0.0] * (2 * offset + 2)
    dist[offset] = 1.0
    alive, partial = 1.0, {}
    total = 0.0
    for k in range(1, 2001):
        total += alive  # adds P(T > k - 1)
        new = [0.0] * len(dist)
        for i, w in enumerate(dist):
            if w:
                new[i - 1] += w / 2
                if i + 1 - offset < 1:
                    new[i + 1] += w / 2
        dist = new
        alive = sum(dist)
        if k in (500, 2000):
            partial[k] = total
    assert alive < 0.02
    assert partial[2000] / partial[500] > 1.9  # sqrt growth: no finite limit
    return "c"


@check("prob-random-walks-005")
def _():
    dist = {1: Fraction(1)}  # red balls, with 2 balls in the urn
    for n in range(98):
        balls = n + 2
        nxt: dict[int, Fraction] = {}
        for red, p in dist.items():
            nxt[red + 1] = nxt.get(red + 1, 0) + p * Fraction(red, balls)
            nxt[red] = nxt.get(red, 0) + p * Fraction(balls - red, balls)
        dist = nxt
    return dist[50]


@check("prob-random-walks-006")
def _():
    hits = 0
    for steps in itertools.product((1, -1), repeat=10):
        pos = best = 0
        for s in steps:
            pos += s
            best = max(best, pos)
        hits += best >= 4
    return Fraction(hits, 2**10)


@check("prob-random-walks-007")
def _():
    for m in range(1, 12):
        # outcomes: first win at bet k <= m gives +1; m losses lose 2^m - 1
        ev = sum(Fraction(1, 2**k) * 1 for k in range(1, m + 1)) - Fraction(1, 2**m) * (2**m - 1)
        assert ev == 0


# ---------------------------------------------------------------- games and optimal stopping


@check("prob-games-001")
def _():
    def trial(r):
        turn = 0
        while r.randint(1, 6) != 6:
            turn ^= 1
        return turn == 0

    return simulate(trial)


def reroll_once_value() -> Fraction:
    """Best of all 64 keep-sets for the first roll, by enumeration."""
    best = Fraction(0)
    for keep in itertools.product((False, True), repeat=6):
        v = Fraction(0)
        for first, k in zip(DIE, keep):
            v += Fraction(1, 6) * (first if k else Fraction(7, 2))
        best = max(best, v)
    return best


@check("prob-games-002")
def _():
    return reroll_once_value()


@check("prob-games-003")
def _():
    game_a = Fraction(sum(max(o) for o in dice(2)), 36)
    game_b = reroll_once_value()
    return "a" if game_a > game_b else ("b" if game_b > game_a else "c")


@check("prob-games-004")
def _():
    top = 300  # far above any sensible total; beyond it, stopping is clearly optimal
    value: dict[int, Fraction] = {}
    for t in range(top, -1, -1):
        cont = sum(Fraction(1, 6) * value.get(t + k, Fraction(t + k)) for k in range(2, 7))
        value[t] = max(Fraction(t), cont)
    stop = [t for t in range(top) if value[t] == t]
    assert all(t in stop for t in range(stop[0], top))  # a single threshold
    assert abs(float(value[0]) - 8.14) < 0.01
    return stop[0]


@check("prob-games-005")
def _():
    loaded = {0, 1}
    clicks = [c for c in range(6) if c not in loaded]  # the opponent's chamber, given the click
    no_spin = Fraction(sum((c + 1) % 6 not in loaded for c in clicks), len(clicks))
    spin = Fraction(sum(c not in loaded for c in range(6)), 6)
    return "a" if no_spin > spin else ("b" if spin > no_spin else "c")


@check("prob-games-006")
def _():
    orders = sorted(set(itertools.permutations("RRBB")))
    prefixes = sorted({o[:k] for o in orders for k in range(4)})
    best = Fraction(-100)
    for policy in itertools.product((False, True), repeat=len(prefixes)):  # True = stop here
        stop = dict(zip(prefixes, policy))
        total = Fraction(0)
        for o in orders:
            gain = 0
            for k in range(4):
                if stop[o[:k]]:
                    break
                gain += 1 if o[k] == "R" else -1
            total += Fraction(gain, len(orders))
        best = max(best, total)
    return best


@check("prob-games-007")
def _():
    n = 4

    @lru_cache(maxsize=None)
    def value(history: tuple[int, ...]) -> Fraction:
        """Best success probability given the relative ranks seen (0 = best so far), before deciding on the last."""
        i = len(history)
        hire_now = Fraction(i, n) if history[-1] == 0 else Fraction(0)
        if i == n:
            return hire_now
        cont = sum(Fraction(1, i + 1) * value(history + (r,)) for r in range(i + 1))
        return max(hire_now, cont)

    # brute-force check of the recursion's premise on all permutations, for the r = 1 rule
    wins = 0
    for perm in itertools.permutations(range(n)):  # larger is better
        hired = next((x for k, x in enumerate(perm) if k >= 1 and x > max(perm[:k])), perm[-1])
        wins += hired == n - 1
    assert Fraction(wins, math.factorial(n)) == Fraction(11, 24)
    return value((0,))


@check("prob-games-008")
def _():
    n = 1000

    def p(r):
        return Fraction(r, n) * sum(Fraction(1, i - 1) for i in range(r + 1, n + 1)) if r else Fraction(1, n)

    approx = {r: float(p(r)) for r in range(360, 380)}
    r_best = max(approx, key=approx.get)
    assert abs(r_best / n - 1 / math.e) < 0.005
    assert abs(approx[r_best] - 1 / math.e) < 0.002


@check("prob-games-009")
def _():
    def g(f):
        return 0.6 * math.log(1 + f) + 0.4 * math.log(1 - f)

    grid = [k / 10000 for k in range(0, 9999)]
    f_best = max(grid, key=g)
    assert abs(f_best - 0.2) < 1e-3
    assert abs(g(0.2) - 0.020) < 0.001 and g(0.4) < 0


@check("prob-games-010")
def _():
    # smaller amount uniform on 1..100; envelope picked at random
    gain_by_x: dict[int, Fraction] = {}
    weight_by_x: dict[int, Fraction] = {}
    unconditional = Fraction(0)
    for a in range(1, 101):
        for mine, other in ((a, 2 * a), (2 * a, a)):
            w = Fraction(1, 200)
            unconditional += w * (other - mine)
            gain_by_x[mine] = gain_by_x.get(mine, 0) + w * (other - mine)
            weight_by_x[mine] = weight_by_x.get(mine, 0) + w
    assert unconditional == 0
    assert gain_by_x[3] > 0  # odd amount: surely the smaller envelope
    assert gain_by_x[150] < 0  # above 100: surely the larger


@check("prob-discrete-008")
def _():
    def leaves(items, p):
        if len(items) == 1:
            return {items[0]: p}
        h = (len(items) + 1) // 2
        return {**leaves(items[:h], p / 2), **leaves(items[h:], p / 2)}

    got = leaves([1, 2, 3, 4, 5, 6], Fraction(1))
    assert got == {1: Fraction(1, 8), 2: Fraction(1, 8), 3: Fraction(1, 4), 4: Fraction(1, 8), 5: Fraction(1, 8), 6: Fraction(1, 4)}
    for n in range(2, 40):
        fair = set(leaves(list(range(n)), Fraction(1)).values()) == {Fraction(1, n)}
        assert fair == (n & (n - 1) == 0)
    # rejection with three bits: E = 3 + P(reject) E
    (e,) = solve([[1 - Fraction(sum(v >= 6 for v in range(8)), 8)]], [Fraction(3)])
    assert e == 4


@check("prob-expectation-009")
def _():
    ps = [Fraction(x, 10) for x in (9, 8, 7, 6, 2)]
    total = Fraction(0)
    for on in itertools.product((0, 1), repeat=5):
        pr = Fraction(1)
        for w, p in zip(on, ps):
            pr *= p if w else 1 - p
        total += pr * Fraction(sum(c <= sum(on) for c in range(6)), 6)
    return total


@check("prob-conditional-012")
def _():
    num = den = 0
    for blue in range(21):
        den += math.perm(blue, 3) * 17
        num += math.perm(blue, 4)
    return Fraction(num, den)


@check("prob-discrete-009")
def _():
    def first_at(n, p):
        total = Fraction(0)
        for s in itertools.product("GB", repeat=n):
            w = "".join(s)
            if w.find("GB") == n - 2:
                total += p ** w.count("G") * (1 - p) ** w.count("B")
        return total

    grid = {k: first_at(5, Fraction(k, 200)) for k in range(201)}
    best = max(grid, key=grid.get)
    assert best == 100
    six = {k: first_at(6, Fraction(k, 200)) for k in range(201)}
    assert max(six.values()) in (six[48], six[49]) and six[48] == six[152]
    return grid[best]


@check("prob-first-step-009")
def _():
    def expected(n, start, flip_both):
        states = list(range(1, n))
        a = [[Fraction(0)] * len(states) for _ in states]
        for r, s in enumerate(states):
            a[r][r] += 1
            tokens = [1] * s + [0] * (n - s)
            for i, j in itertools.permutations(range(n), 2):
                t = tokens[:]
                if flip_both:
                    t[i], t[j] = 1 - t[i], 1 - t[j]
                else:
                    t[j] = t[i]
                if 0 < sum(t) < n:
                    a[r][states.index(sum(t))] -= Fraction(1, n * (n - 1))
        return a, states.index(start)

    a, i = expected(5, 3, False)
    b, j = expected(4, 2, True)
    # with four tokens and the switching rule, the odd counts can never finish: keep only the even state
    assert 1 / b[j][j] == 3 and all(b[j][k] == 0 for k in range(3) if k != j)
    win = solve(a, [Fraction(0), Fraction(0), Fraction(0), Fraction(1, 5)])
    assert win[i] == Fraction(3, 5)
    return solve(a, [Fraction(1)] * 4)[i]


@check("prob-continuous-011")
def _():
    def trial(keep):
        def run(rng):
            left, length = 0.0, 30.0
            for _ in range(20):
                left += rng.random() * length * (1 - keep)
                length *= keep
            return (left - 15) ** 2

        return run

    third = simulate(trial(1 / 3), 40_000)
    assert abs(third.mean - 900 / 24) < 4 * third.stderr
    v = simulate(trial(0.5), 120_000)
    sd = math.sqrt(v.mean)
    return type(v)(sd, v.stderr / (2 * sd), v.trials)


@check("prob-counting-009")
def _():
    def chance(n):
        def ok(perm):
            row = list(perm)
            for i in range(n - 1):
                if row[i] > row[i + 1]:
                    row[i], row[i + 1] = row[i + 1], row[i]
            return row == sorted(row)

        return prob(ok, itertools.permutations(range(n)))

    assert all(chance(n) == Fraction(2 ** (n - 1), math.factorial(n)) for n in (2, 3, 4, 5, 7))
    return chance(6)


@check("prob-counting-010")
def _():
    def chance(numbers, parity):
        def ok(odd_cells):
            g = [int(c in odd_cells) for c in range(9)]
            lines = [g[3 * r : 3 * r + 3] for r in range(3)] + [g[c::3] for c in range(3)]
            return all(sum(line) % 2 == parity for line in lines)

        return prob(ok, itertools.combinations(range(9), sum(n % 2 for n in numbers)))

    assert chance(range(1, 10), 1) == Fraction(1, 14) and chance(range(1, 10), 0) == 0
    return chance(range(2, 11), 0)


@check("prob-discrete-010")
def _():
    for p in (Fraction(1, 3), Fraction(5, 7), Fraction(318309886, 10**9)):
        win = tosses = Fraction(0)
        rest = p
        for k in range(1, 60):
            rest *= 2
            bit = int(rest >= 1)
            rest -= bit
            win += Fraction(bit, 2**k)
            tosses += Fraction(k, 2**k)
        assert abs(win - p) < Fraction(1, 10**15) and abs(tosses - 2) < Fraction(1, 10**12)


@check("prob-continuous-012")
def _():
    n = 1500
    pts = [1 + 3 * (i + 0.5) / n for i in range(n)]
    return sum(x / y for x in pts for y in pts) / n**2


@check("prob-counting-011")
def _():
    # the whole game, gold draws included: solve for the gold loop at each state
    @lru_cache(None)
    def win(w, b, kept_w, kept):
        if kept == 3:
            return Fraction(int(kept_w >= 2))
        n = w + b + 5
        move = Fraction(0)
        if w:
            move += Fraction(w, n) * win(w - 1, b, kept_w + 1, kept + 1)
        if b:
            move += Fraction(b, n) * win(w, b - 1, kept_w, kept + 1)
        return move / (1 - Fraction(5, n))

    assert win(5, 5, 0, 0) == Fraction(1, 2)
    return win(6, 4, 0, 0)


@check("prob-symmetry-009")
def _():
    def survivors(order):
        # order[0] is at the front; remove any robot directly ahead of a faster one until none is left
        track = list(order)
        i = 0
        while i < len(track) - 1:
            if track[i + 1] > track[i]:
                del track[i]
                i = max(i - 1, 0)
            else:
                i += 1
        return len(track)

    total = sum(survivors(p) for p in itertools.permutations(range(8)))
    return Fraction(total, math.factorial(8))


@check("prob-counting-012")
def _():
    def free(n):
        return sum(all(t % k for k in range(2, 11)) for t in range(1, n + 1))

    assert free(1000) == 228
    return Fraction(free(420), 420)


@check("prob-discrete-011")
def _():
    row = [1]
    for _ in range(144):
        row = [x + y for x, y in zip([0] + row, row + [0])]
    price = 20 * Fraction(sum(row[93:]), 2**144)
    dollars = {"a": 7.0, "b": 0.5, "c": 0.005, "d": 1e-8}
    return min(dollars, key=lambda c: abs(math.log(float(price) / dollars[c])))


@check("prob-symmetry-010")
def _():
    day = 86400.0

    def closest(rng):
        t = sorted(rng.random() for _ in range(120))
        return day * min(min(y - x for x, y in zip(t, t[1:])), 1 - t[-1] + t[0])

    near = simulate(lambda rng: closest(rng) < 3, 10_000)
    assert abs(near.mean - 0.39) < 4 * near.stderr + 0.005
    return simulate(closest, 25_000)


@check("prob-symmetry-011")
def _():
    def mutual(rng):
        best = [(-1.0, -1)] * 10
        for i in range(10):
            for j in range(i):
                w = rng.random()
                if w > best[i][0]:
                    best[i] = (w, j)
                if w > best[j][0]:
                    best[j] = (w, i)
        return sum(best[best[i][1]][1] == i for i in range(10)) / 2

    return simulate(mutual, 60_000)


@check("prob-continuous-013")
def _():
    def waits(gaps, cells=10):
        # the wait falls linearly within a gap, so midpoints of equal cells give its mean exactly
        out = []
        for g in gaps:
            out += [g - Fraction(2 * i + 1, 2 * cells) for i in range(g * cells)]
        return out

    a, b = waits([12] * 3), waits([6, 6, 24])
    mean = [sum(w) / len(w) for w in (a, b)]
    var = [float(sum(x * x for x in w) / len(w) - m * m) for w, m in zip((a, b), mean)]
    assert mean[0] == 6 and abs(var[0] - 12) < 0.01 and abs(var[1] - 51) < 0.01
    return mean[1]


@check("prob-discrete-012")
def _():
    total = [1.0]
    for _ in range(60):
        nxt = [0.0] * (len(total) + 6)
        for s, p in enumerate(total):
            for f in DIE:
                nxt[s + f] += p / 6
        total = nxt
    heads = [math.comb(400, h) / 2**400 for h in range(401)]
    below = [0.0]
    for h in heads:
        below.append(below[-1] + h)
    assert abs(sum(p * heads[s] for s, p in enumerate(total)) - 0.02) < 0.002
    return sum(p * below[s] for s, p in enumerate(total))


@check("prob-discrete-013")
def _():
    # bisect for the rate that gives 0.936 in 90 minutes, then sum the Poisson probabilities for 30
    lo, hi = 0.0, 1.0
    for _ in range(200):
        mid = (lo + hi) / 2
        if 1 - math.exp(-90 * mid) < 0.936:
            lo = mid
        else:
            hi = mid
    m = 30 * lo
    assert abs(60 * lo - 1.83) < 0.005
    return sum(math.exp(-m) * m**k / math.factorial(k) for k in range(1, 40))


@check("prob-discrete-014")
def _():
    def odd(ps):
        total = Fraction(0)
        for s in itertools.product((0, 1), repeat=len(ps)):
            pr = Fraction(1)
            for w, p in zip(s, ps):
                pr *= p if w else 1 - p
            total += pr if sum(s) % 2 else 0
        return total

    half = Fraction(1, 2)
    rules = {
        "a": lambda ps: all(p == half for p in ps),
        "b": lambda ps: any(p == half for p in ps),
        "c": lambda ps: sum(ps) == half * len(ps),
        "d": lambda ps: sorted(ps) == sorted(1 - p for p in ps) and len(ps) % 2 == 0,
    }
    grid = [Fraction(k, 10) for k in range(11)]
    for n in (1, 2, 3):
        for ps in itertools.product(grid, repeat=n):
            fair = odd(ps) == half
            rules = {c: r for c, r in rules.items() if r(ps) == fair}
    (only,) = rules
    return only


@check("prob-conditional-013")
def _():
    kids = [(sex, season) for sex in "GB" for season in range(4)]
    yes = [f for f in itertools.product(kids, repeat=2) if ("G", 0) in f]
    return prob(lambda f: f[0][0] == f[1][0] == "G", yes)


@check("prob-symmetry-012")
def _():
    def pieces(rng):
        a, b = sorted((18 * rng.random(), 18 * rng.random()))
        return sorted((a, b - a, 18 - b))

    for i, m in ((0, 2), (1, 5)):
        s = simulate(lambda rng: pieces(rng)[i], 100_000)
        assert abs(s.mean - m) < 4 * s.stderr
    return simulate(lambda rng: pieces(rng)[2], 300_000)


@check("prob-first-step-010")
def _():
    # the recurrence itself, with the running sum of the earlier expectations
    total = e = 0.0
    for n in range(1, 1_000_001):
        e = 1 + total / n
        total += e
    return e


@check("prob-random-walks-008")
def _():
    # run the distribution of wealth forward; above 90 dollars ruin has probability below 1e-18
    top = 90
    now = [0.0] * (top + 3)
    now[3] = 1.0
    broke = 0.0
    for _ in range(2500):
        nxt = [0.0] * (top + 3)
        for w in range(1, top + 1):
            if now[w]:
                nxt[w + 2] += now[w] / 2
                nxt[w - 1] += now[w] / 2
        broke += nxt[0]
        now = nxt
    assert sum(now[1 : top + 1]) < 1e-12
    return broke


@check("prob-random-walks-009")
def _():
    def paths(n, up_chance):
        out = {}

        def go(path, u, d, p):
            if u + d == 0:
                out[path] = p
                return
            q = up_chance(u, d)
            if q > 0:
                go(path + "U", u - 1, d, p * q)
            if q < 1:
                go(path + "D", u, d - 1, p * (1 - q))

        go("", n, n, Fraction(1))
        return out

    for n in (1, 2, 3, 5):
        got = paths(n, lambda u, d: Fraction(u, u + d))
        assert len(got) == math.comb(2 * n, n) and set(got.values()) == {Fraction(1, math.comb(2 * n, n))}
    forced = paths(2, lambda u, d: Fraction(1, 2) if u and d else Fraction(int(u > 0)))
    assert forced["UUDD"] == Fraction(1, 4) and forced["UDUD"] == Fraction(1, 8)


@check("prob-symmetry-013")
def _():
    points = Counter()
    for order in itertools.permutations((1, 2, 3, 4, 5, 6, 7, 7)):
        best = score = 0
        for c in order:
            if c > best:
                best, score = c, score + 1
        points[score] += 1
    n = math.factorial(8)
    assert Fraction(points[1], n) == Fraction(1, 4)
    return Fraction(sum(s * k for s, k in points.items()), n)


@check("prob-first-step-011")
def _():
    def wait(pattern):
        # state = length of the longest prefix of the pattern that ends the rolls so far
        m = len(pattern)
        a = [[Fraction(int(i == j)) for j in range(m)] for i in range(m)]
        for s in range(m):
            for digit in "0123456789":
                seen = pattern[:s] + digit
                t = next(k for k in range(len(seen), -1, -1) if pattern[:k] == seen[len(seen) - k :])
                if t < m:
                    a[s][t] -= Fraction(1, 10)
        return solve(a, [Fraction(1)] * m)[0]

    assert wait("000") == 1110 and wait("01") == 100
    return wait("00")


@check("prob-variance-011")
def _():
    # exact joint distribution of the two counts after 50 rolls
    n = 50
    ex = ey = exx = eyy = exy = 0
    for x in range(n + 1):
        for y in range(n + 1 - x):
            w = math.comb(n, x) * math.comb(n - x, y) * 6 ** (n - x - y)
            ex += w * x
            ey += w * y
            exx += w * x * x
            eyy += w * y * y
            exy += w * x * y
    t = 8**n
    mx, my = Fraction(ex, t), Fraction(ey, t)
    vx, vy, c = Fraction(exx, t) - mx**2, Fraction(eyy, t) - my**2, Fraction(exy, t) - mx * my
    assert vx == vy and vx + vy - 2 * c == Fraction(25, 2)
    return c / vx


@check("prob-variance-012")
def _():
    # integrate over x > 0: given X = x, Y is normal with mean 0.8 x and sd 0.6
    def cdf(z):
        return 0.5 * math.erfc(-z / math.sqrt(2))

    n, top = 20_000, 10.0
    h = top / n
    total = 0.0
    for i in range(n):
        x = (i + 0.5) * h
        total += math.exp(-x * x / 2) * cdf((x / 2 - 0.8 * x) / 0.6)
    return 2 * total * h / math.sqrt(2 * math.pi)


@check("prob-conditional-014")
def _():
    def joint(py):
        return {(x, y, x ^ y): Fraction(1, 2) * (py if y else 1 - py) for x in (0, 1) for y in (0, 1)}

    def p(j, **fixed):
        return sum(w for k, w in j.items() if all(k["xyz".index(n)] == v for n, v in fixed.items()))

    j, sure = joint(Fraction(9, 10)), joint(Fraction(1))
    right = set()
    if p(j, z=1) == Fraction(1, 2):
        right.add("a")
    for c, n in (("b", "y"), ("c", "x")):
        if all(p(j, z=z, **{n: v}) == p(j, z=z) * p(j, **{n: v}) for z in (0, 1) for v in (0, 1)):
            right.add(c)
    if len({(x, z) for x, _, z in j}) == len(j):
        right.add("d")
    if p(sure, z=1) != Fraction(1, 2):
        right.add("e")
    return right


@check("prob-counting-013")
def _():
    def count(limit):
        ways = Counter({0: 1})
        for _ in range(12):
            nxt = Counter()
            for d, w in ways.items():
                for e in (d - 1, d + 1):
                    if abs(e) <= limit:
                        nxt[e] += w
            ways = nxt
        return ways[0]

    assert count(12) == 924 and count(1) == 64
    return count(2)


@check("prob-variance-013")
def _():
    a = Fraction(4, 5)
    ok = [c for c in (Fraction(k, 1000) for k in range(-1000, 1001)) if 1 + 2 * a * a * c - 2 * a * a - c * c >= 0]
    assert max(ok) == 1
    return min(ok)


@check("prob-variance-014")
def _():
    def trial(rng):
        a, b = 12 * rng.random(), 12 * rng.random()
        return (min(a, b) - 4) * (max(a, b) - 8)

    return simulate(trial)


@check("prob-variance-015")
def _():
    # The maximum over distributions with a given mean and variance is attained on at most three points:
    # solve for the probabilities on every triple of a grid.
    grid = range(70, 136, 5)
    best = Fraction(0)
    for pts in itertools.combinations(grid, 3):
        p = solve([[Fraction(1)] * 3, [Fraction(x) for x in pts], [Fraction((x - 100) ** 2) for x in pts]], [Fraction(1), Fraction(100), Fraction(100)])
        if min(p) >= 0:
            best = max(best, sum(q for q, x in zip(p, pts) if x >= 120))
    return best


@check("prob-games-011")
def _():
    # Every rule: commit or wait for each of the two confidence levels seen at line 10.
    half, late = Fraction(1, 2), Fraction(9, 10)
    values = []
    for stop_high, stop_low in itertools.product((True, False), repeat=2):
        high = 30 * Fraction(9, 10) if stop_high else 20 * late
        low = 30 * half if stop_low else 20 * late
        values.append(half * high + half * low)
    return max(values)


@check("prob-games-012")
def _():
    # Backward over histories, with the chance of a history from exact Beta integrals.
    def weight(r, g):
        return Fraction(math.factorial(r) * math.factorial(g), math.factorial(r + g + 1))

    def value(n):
        nxt = [Fraction(0)] * (n + 1)
        for k in range(n - 1, -1, -1):
            cur = []
            for r in range(k + 1):
                p = weight(r + 1, k - r) / weight(r, k - r)
                cur.append(max(p, 1 - p) + p * nxt[r + 1] + (1 - p) * nxt[r])
            nxt = cur
        return nxt[0]

    assert abs(float(value(100)) - 73.8) < 0.05
    return value(4)


@check("prob-expectation-010")
def _():
    pmf = {t: Fraction(math.comb(20, t), 2**20) for t in range(21)}
    inside = sum(p for t, p in pmf.items() if 84 <= t * (20 - t) <= 100)
    tighter = sum(p for t, p in pmf.items() if 91 <= t * (20 - t) <= 100)
    assert tighter < 0.95 < inside and abs(float(inside) - 0.959) < 0.001
    return sum(p * t * (20 - t) for t, p in pmf.items())


@check("prob-expectation-011")
def _():
    m = lambda t: math.exp(4.5 * t * t)
    h = 1e-4
    g = 1e-2
    fourth = (m(2 * g) - 4 * m(g) + 6 - 4 * m(-g) + m(-2 * g)) / g**4
    assert abs(fourth - 243) < 1
    return (m(h) - 2 + m(-h)) / h**2


@check("prob-variance-016")
def _():
    # Count the hands of 18 cards by their sum, adding one rank at a time.
    ways = [[0] * 365 for _ in range(35)]
    ways[0][0] = 1
    for rank in range(1, 14):
        new = [[0] * 365 for _ in range(35)]
        for k in range(35):
            for s, w in enumerate(ways[k]):
                if w:
                    for c in range(min(4, 34 - k) + 1):
                        new[k + c][s + c * rank] += w * math.comb(4, c)
        ways = new

    def variance(k):
        total = math.comb(52, k)
        m = Fraction(sum(s * w for s, w in enumerate(ways[k])), total)
        return Fraction(sum(s * s * w for s, w in enumerate(ways[k])), total) - m * m

    assert variance(34) == variance(18) and abs(math.sqrt(variance(26)) - 13.62) < 0.005
    return math.sqrt(variance(18))


@check("prob-games-013")
def _():
    from fractions import Fraction as Fr

    def value(p, q):
        """Your average profit when the opponent picks the better of always calling and always folding."""
        out = []
        for call in (True, False):
            total = Fr(0)
            for ace, raised in ((True, p), (False, q)):
                shown = 2 if ace else -2
                after = (5 if ace else -5) if call else 2
                total += Fr(1, 2) * (raised * after + (1 - raised) * shown)
            out.append(total)
        return min(out)

    grid = [Fr(k, 70) for k in range(71)]
    best = max(value(p, q) for p in grid for q in grid)
    plans = [(p, q) for p in grid for q in grid if value(p, q) == best]
    assert best == Fr(6, 7) and len(plans) == 1 and plans[0][0] == 1
    assert value(Fr(1), Fr(0)) == 0
    return plans[0][1]


@check("prob-counting-014")
def _():
    from functools import lru_cache

    def tilings(rows, cols):
        full = (1 << (rows * cols)) - 1

        @lru_cache(None)
        def go(mask):
            if mask == full:
                return 1
            i = next(k for k in range(rows * cols) if not mask >> k & 1)  # cells run down each column in turn
            total = 0
            if i % rows < rows - 1 and not mask >> (i + 1) & 1:
                total += go(mask | 3 << i)
            if i + rows < rows * cols:
                total += go(mask | 1 << i | 1 << (i + rows))
            return total

        return go(0)

    assert tilings(2, 10) == 89 and tilings(3, 2) == 3 and tilings(3, 9) == 0
    return tilings(3, 10)
