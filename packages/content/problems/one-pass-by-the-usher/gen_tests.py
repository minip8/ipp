"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against changing every stretch and counting."""
import itertools, json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(seats):
    counts, up = {seats.count("U")}, seats.count("U")
    for i in range(len(seats)):
        now = up
        for seat in seats[i:]:
            now += 1 if seat == "D" else -1
            counts.add(now)
    return len(counts)


def case(id, hidden, seats, explanation=None):
    assert 1 <= len(seats) <= 10**5 and set(seats) <= set("UD"), id
    got = mod.Solution().possibleCounts(seats)
    if len(seats) <= 1000: assert got == brute(seats), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "possibleCounts", "args": [seats]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


for n in range(1, 11):
    for row in itertools.product("UD", repeat=n):
        assert mod.Solution().possibleCounts("".join(row)) == brute("".join(row)), row

rng = random.Random(41)
rand = lambda n, down: "".join("D" if rng.random() < down else "U" for _ in range(n))
runs = lambda n, longest: "".join(rng.choice("UD") * rng.randint(1, longest) for _ in range(n))
tests = [
    case("s1", False, "DDUD", "0, 1, 2 and 3 seats up are possible, as in the table; 4 is not."),
    case("s2", False, "U", "The seat stays up or is put down: 1 or 0."),
    case("s3", False, "UUDDUUUD", "Five seats are up. Changing the two neighbouring D seats gives 7, and changing the three neighbouring U seats gives 2. Every count from 2 to 7 is possible and no other, which makes 6."),
    case("h-single-down", True, "D"),
    case("h-all-up", True, "U" * 50),
    case("h-all-down", True, "D" * 50),
    case("h-alternating", True, "UD" * 40),
    case("h-across-the-gap", True, "DDDUDDD"),
    case("h-across-both", True, "UUUUDUUUUDDDUDDDDUDD"),
    case("h-rand-0", True, rand(30, 0.5)),
    case("h-rand-1", True, rand(300, 0.3)),
    case("h-rand-2", True, rand(1000, 0.55)),
    case("h-runs", True, runs(60, 20)),
    case("h-halves", True, "U" * 15000 + "D" * 15000),
    case("h-large", True, rand(10**5, 0.5)),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
