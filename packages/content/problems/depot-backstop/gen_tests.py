"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a version that keeps a history of accepted movements and adds it up for every question."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(entries, depot):
    todo = [(int(f[0]), i, f[1], f[2], int(f[3])) for i, f in enumerate(e.split(" ") for e in entries)]
    moves = []
    total = lambda camp, item: sum(m[2] for m in moves if m[0] == camp and m[1] == item)
    while todo:
        now = min(todo); todo.remove(now)
        _, _, camp, item, change = now
        if change > 0: moves.append((camp, item, change)); continue
        want, own = -change, total(camp, item)
        if want <= own: moves.append((camp, item, -want)); continue
        if camp == depot or want > own + total(depot, item): continue
        moves += [(camp, item, -own), (depot, item, own - want)]
    out = []
    for camp in sorted({m[0] for m in moves}):
        for item in sorted({m[1] for m in moves}):
            if total(camp, item): out.append(f"{camp} {item} {total(camp, item)}")
    return out


def case(id, hidden, entries, depot, explanation=None):
    got = mod.Solution().finalStock(list(entries), depot)
    if len(entries) <= 300: assert got == brute(entries, depot), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "finalStock", "args": [entries, depot]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, camps, items, span, most, give=0.5):
    out = []
    for _ in range(n):
        camp = rng.choice(camps)
        sign = 1 if rng.random() < give else -1
        out.append(f"{rng.randint(0, span)} {camp} {rng.choice(items)} {sign * rng.randint(1, most)}")
    return out


CAMPS = ["base", "ridge", "cove", "floe", "moraine", "bay", "bayside", "col"]
ITEMS = ["fuel", "flour", "rope", "tea", "te"]
rng = random.Random(41)

for _ in range(3000):  # small cases, checked but not kept
    case("small", True, rand(rng, rng.randint(1, 9), CAMPS[:3], ITEMS[:2], 4, 6, 0.6), "base")

tests = [
    case("s1", False, ["10 base fuel 50", "20 ridge fuel 30", "40 ridge fuel -45", "30 ridge flour 8", "50 ridge fuel -36"], "base",
         "As in the table. The refused withdrawal at time 50 changes nothing, and the fuel of ridge is 0, so it is not listed."),
    case("s2", False, ["7 hub tea 5", "7 hub tea -6", "9 cove tea -3", "9 cove tea 4", "8 cove rope 2", "12 cove rope -3"], "hub",
         "The depot has 5 tea and cannot take 6. At time 9 cove has no tea yet, so the depot gives 3, and only then do the 4 arrive. The depot has no rope, so the last entry is refused."),
    case("s3", False, ["100 floe rope 10", "9 floe rope -4", "20 main rope 4", "100 floe rope -14"], "main",
         "At time 9 nobody has rope, so that withdrawal is refused. At time 100 floe uses its own 10 and all 4 of the depot. Every stock is 0."),
    case("h-single-refused", True, ["0 col tea -1"], "base"),
    case("h-depot-not-itself", True, ["1 base fuel 10", "2 base fuel -15", "3 base fuel -10", "4 base fuel 3"], "base"),
    case("h-no-trace", True, ["1 bay tea 6", "1 base tea 3", "2 bay tea -10", "3 bay tea -6", "4 bay tea -4", "5 bay tea -3", "6 bay tea 1"], "base"),
    case("h-no-depot-entries", True, ["5 bay tea 6", "6 bay tea -7", "7 bay tea -5"], "base"),
    case("h-ties-keep-order", True, ["3 col fuel -5", "3 col fuel 5", "3 col fuel -2", "3 base fuel 1", "3 col fuel -4", "3 col fuel -1", "3 col fuel 9"], "base"),
    case("h-prefix-names", True, ["1 bayside tea 1", "1 bay te 2", "1 bay tea 3", "1 bayside te 4", "1 ba yte 5", "1 bay fuel 6"], "bay"),
    case("h-not-repaid", True, ["1 base fuel 20", "2 cove fuel -15", "3 cove fuel 30", "4 ridge fuel -6", "5 ridge fuel -5"], "base"),
    case("h-big", True, [f"{10**9 - i} {c} fuel {10**9}" for i in range(20) for c in ("base", "col")] + [f"{10**9} col fuel {-10**9}"] * 30, "base"),
]
for i, (n, c, it, span, most, give) in enumerate([(20, 2, 1, 10, 9, .5), (60, 4, 2, 50, 20, .5), (150, 8, 5, 30, 50, .6), (300, 5, 3, 10**9, 10**9, .45)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, n, CAMPS[:c], ITEMS[:it], span, most, give), "base"))
names = ["".join(rng.choice("abcdefghij") for _ in range(rng.randint(1, 6))) for _ in range(300)]
tests.append(case("h-large", True, rand(rng, 6000, names + [names[0]] * 150, ITEMS, 10**6, 10**6, .5), names[0]))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
