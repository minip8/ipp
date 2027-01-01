"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a search over every state of the pond, and on longer ponds against a simulation that moves
the rightmost frogs first."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(pond):
    """Fewest flies left in any state that can be reached."""
    seen, todo = {pond}, [pond]
    for s in todo:  # grows while it is read
        for i in range(len(s) - 3):
            if s[i] == "F" and s[i + 3] != "F":
                nxt = s[:i] + "." + s[i + 1:i + 3] + "F" + s[i + 4:]
                if nxt not in seen: seen.add(nxt); todo.append(nxt)
    return pond.count("*") - min(s.count("*") for s in seen)


def simulate(pond):
    s = list(pond)
    for i in range(len(s) - 1, -1, -1):
        if pond[i] != "F": continue
        at = i
        for to in range(i + 3, len(s), 3):
            if s[to] == "F": break
            s[at], s[to] = ".", "F"; at = to
    return pond.count("*") - s.count("*")


def case(id, hidden, pond, explanation=None):
    got = mod.Solution().mostFlies(pond)
    if len(pond) <= 15: assert got == brute(pond), id
    if len(pond) <= 2000: assert got == simulate(pond), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "mostFlies", "args": [pond]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


rng = random.Random(355)
def rand(n, frogs, flies): return "".join(rng.choices("F*.", [frogs, flies, 1 - frogs - flies], k=n))


for _ in range(1500):
    p = rand(rng.randint(1, 13), rng.choice([0.1, 0.3, 0.6]), 0.35)
    assert mod.Solution().mostFlies(p) == brute(p) == simulate(p), p
tests = [
    case("s1", False, "*F.F**.*.", "The frog on pad 1 eats the flies on pads 4 and 7. Nothing reaches pads 0 and 5."),
    case("s2", False, "F..F..*..*", "The frog on pad 3 eats the flies on pads 6 and 9. The frog on pad 0 can follow it, but there is nothing left to eat."),
    case("s3", False, "F**.**", "The only frog can land on pad 3 and nowhere else. It hops over the flies without eating them."),
    case("h-one-pad", True, "*"),
    case("h-no-frogs", True, "***.***"),
    case("h-no-flies", True, "F.F.F...."),
    case("h-full-of-frogs", True, "FFFFFF***"),
    case("h-frogs-at-the-end", True, "******FFF"),
    case("h-between-frogs", True, "F..*.*F..*..F.**"),
]
for i, (n, a, b) in enumerate([(15, 0.2, 0.5), (100, 0.03, 0.6), (100, 0.4, 0.4), (2000, 0.002, 0.5)]):
    tests.append(case(f"h-rand-{i}", True, rand(n, a, b)))
tests.append(case("h-late-frogs", True, "*" * 20000 + "F" + "*" * 15000 + "F" + "*" * 10000))
tests.append(case("h-large", True, "FFF" * 15000 + "*" * 55000))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
