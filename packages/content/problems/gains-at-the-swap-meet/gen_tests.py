"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against real cash, stock and prices with arbitrary starting prices."""
import json, random, re, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

LINE = re.compile(r"tell|(in|out) [a-z]{1,10} [1-9]\d*|shift [a-z]{1,10} (0|-?[1-9]\d*)")


def brute(log, start):
    cash, cards, price, out = 0, {}, {}, []
    for line in log:
        p = line.split(" ")
        if p[0] == "tell":
            out.append(cash + sum(n * price[c] for c, n in cards.items()))
            continue
        price.setdefault(p[1], start(p[1])); cards.setdefault(p[1], 0)
        if p[0] == "shift": price[p[1]] += int(p[2])
        elif p[0] == "in": cards[p[1]] += int(p[2]); cash -= int(p[2]) * price[p[1]]
        else: cards[p[1]] -= int(p[2]); cash += int(p[2]) * price[p[1]]
        assert price[p[1]] >= 0
    return out


def case(id, hidden, log, explanation=None):
    assert 1 <= len(log) <= 10**5
    for line in log:
        assert LINE.fullmatch(line), line
        if line != "tell": assert abs(int(line.split()[2])) <= 1000, line
    got = mod.Solution().gains(list(log))
    if len(log) <= 1000:
        assert got == brute(log, lambda c: 10**6) == brute(log, lambda c: 10**6 + 977 * len(c) + ord(c[0])), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "gains", "args": [log]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def names(rng, n):
    found = {}
    for _ in range(3 * n): found["".join(rng.choice("abcdefghijklmnopqrstuvwxyz") for _ in range(rng.randint(1, 10) if n < 50 else 4))] = 1
    return list(found)[:n]


def rand(rng, n, kinds, most, step, tell):
    cards, log = names(rng, kinds), []
    for _ in range(n):
        r = rng.random()
        c = rng.choice(cards)
        if r < tell: log.append("tell")
        elif r < tell + (1 - tell) / 2: log.append(f"shift {c} {rng.randint(-step, step)}")
        else: log.append(f"{rng.choice(['in', 'out'])} {c} {rng.randint(1, most)}")
    return log


rng = random.Random(506)
for _ in range(1500):
    case("small", True, rand(rng, rng.randint(1, 14), rng.randint(1, 3), 4, 4, 0.3))

tests = [
    case("s1", False, ["in fox 10", "shift fox 3", "tell", "out fox 4", "shift fox -5", "shift hen 8", "tell", "tell"],
         "Plus 30 on ten foxes, then minus 30 on the six that are left."),
    case("s2", False, ["out owl 5", "shift owl -20", "tell", "in owl 5", "shift owl 300", "tell"],
         "Five owls are sold and bought back 20 cents cheaper, a gain of 100. After that Ines neither holds nor owes any, so the last change does not matter."),
    case("s3", False, ["tell", "shift elk 50", "in elk 2", "in bee 1", "shift bee -7", "tell", "shift elk 10", "tell"],
         "The elk's first change came before she bought. The bee loses 7, then the two elks gain 20."),
    case("h-only-tell", True, ["tell"]),
    case("h-no-tell", True, ["in ant 3", "shift ant 4"]),
    case("h-through-zero", True, ["in cat 3", "shift cat 5", "out cat 8", "shift cat 5", "tell", "shift cat -9", "tell", "in cat 5", "shift cat 100", "tell"]),
    case("h-words-as-names", True, ["in tell 2", "in in 3", "shift tell 5", "tell", "out out 4", "shift out 6", "shift in -1", "shift shift 9", "tell"]),
    case("h-prefix-names", True, ["in a 1", "in aa 10", "in aaa 100", "shift aa 3", "tell", "shift a 7", "tell", "shift aaa -1", "tell", "shift b 0", "tell"]),
    case("h-overflow", True, ["in whale 1000"] * 900 + ["shift whale 1000"] * 90 + ["tell"] + ["out whale 1000"] * 9 + ["tell"]),
]
for i, a in enumerate([(30, 2, 9, 9, 0.3), (200, 4, 50, 30, 0.2), (1000, 40, 1000, 1000, 0.3)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, *a)))
tests.append(case("h-large", True, [f"in {c} {rng.randint(1, 999)}" for c in names(rng, 3000)] + rand(rng, 6500, 3000, 1000, 1000, 0.6)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
