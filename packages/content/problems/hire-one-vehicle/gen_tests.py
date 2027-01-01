"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against distances relaxed over the whole grid until nothing changes."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(island, minutes, cents):
    trips = []
    for v in range(4):
        dist = {(r, c): 0 if ch == "H" else 10**9 for r, row in enumerate(island) for c, ch in enumerate(row) if ch in f"HL{v}"}
        for _ in range(len(dist)):
            changed = False
            for (r, c), d in dist.items():
                near = min(dist.get(p, 10**9) for p in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1))) + 1
                if near < d: dist[r, c] = near; changed = True
            if not changed: break
        d = next(d for (r, c), d in dist.items() if island[r][c] == "L")
        if d < 10**9: trips.append((d * minutes[v], d * cents[v], v))
    return min(trips)[2] if trips else -1


def case(id, hidden, island, minutes, cents, explanation=None, want=None):
    flat = "".join(island)
    assert flat.count("H") == flat.count("L") == 1 and len({len(r) for r in island}) == 1 and set(flat) <= set("HL0123#"), id
    got = mod.Solution().bestVehicle(list(island), list(minutes), list(cents))
    if len(flat) <= 1000: assert got == brute(island, minutes, cents), id
    if want is not None: assert got == want, (id, got)
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "bestVehicle", "args": [island, minutes, cents]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, rows, cols, kinds, top):
    """Random cells, with some ways of a single kind drawn from H to L."""
    g = [[rng.choice(kinds) for _ in range(cols)] for _ in range(rows)]
    (hr, hc), (lr, lc) = rng.sample([(r, c) for r in range(rows) for c in range(cols)], 2)
    for v in rng.sample("0123", rng.randint(0, 4)):
        r, c = hr, hc
        for _ in range(4 * (rows + cols)):
            if (r, c) == (lr, lc): break
            if rng.random() < 0.25: dr, dc = rng.choice([(0, 1), (0, -1), (1, 0), (-1, 0)])
            elif r != lr and (c == lc or rng.random() < 0.5): dr, dc = (1 if lr > r else -1), 0
            else: dr, dc = 0, (1 if lc > c else -1)
            if 0 <= r + dr < rows and 0 <= c + dc < cols: r, c = r + dr, c + dc; g[r][c] = v
    g[hr][hc], g[lr][lc] = "H", "L"
    return ["".join(r) for r in g], [rng.randint(1, top) for _ in range(4)], [rng.randint(0, top) for _ in range(4)]


def snake(n, v):
    """One winding way through an n by n map (n odd)."""
    rows = [v * n if r % 2 == 0 else ("#" * (n - 1) + v if r % 4 == 1 else v + "#" * (n - 1)) for r in range(n)]
    end = n - 1 if n % 4 == 1 else 0
    rows[0] = "H" + rows[0][1:]
    rows[-1] = rows[-1][:end] + "L" + rows[-1][end + 1:]
    return rows


rng = random.Random(49)
for _ in range(1500):
    case("check", True, *rand(rng, rng.randint(1, 6), rng.randint(2, 6), rng.choice(["0123", "0123#", "01", "0011#"]), rng.choice([2, 4, 20])))
tests = [
    case("s1", False, ["H00L", "13#1", "1111"], [5, 2, 1, 1], [10, 25, 5, 5],
         "The bicycle needs 3 moves, 15 minutes. The scooter needs 7 moves, 14 minutes. The other two have no way to the hotel.", want=1),
    case("s2", False, ["222", "2H2", "2#2", "2L3", "333"], [1, 1, 3, 3], [1, 1, 20, 10],
         "The horse cart needs 4 moves: 12 minutes for 80 cents. The pedal boat cannot even leave the harbour, and the bicycle and the scooter have no cells at all.", want=2),
    case("s3", False, ["H33", "1#3", "11L"], [1, 6, 1, 6], [0, 9, 0, 8],
         "Scooter and pedal boat both need 4 moves and 24 minutes. The boat costs 32 cents, the scooter 36.", want=3),
    case("h-next-door", True, ["HL"], [3, 3, 3, 3], [4, 2, 2, 7], want=1),
    case("h-next-door-all-equal", True, ["L", "H"], [1, 1, 1, 1], [0, 0, 0, 0], want=0),
    case("h-walled-in", True, ["#0#0", "#H#L", "#0#0"], [1, 1, 1, 1], [1, 1, 1, 1], want=-1),
    case("h-only-by-changing", True, ["H01L", "2##2", "3333"], [1, 1, 1, 1], [1, 1, 1, 1], want=-1),
    case("h-dearer-per-move-cheaper-trip", True, ["H00L", "1##1", "1111"], [7, 3, 1, 1], [9, 4, 1, 1], want=0),
    case("h-tie-on-trip", True, ["H00L", "1##1", "1111"], [7, 3, 1, 1], [7, 3, 1, 1], want=0),
    case("h-tie-cheaper-long-way", True, ["H33L", "1##1", "1111"], [1, 3, 1, 7], [1, 3, 1, 8], want=1),
    case("h-more-moves-less-time", True, ["2222222", "2H333L2", "2#####2", "0000000"], [1, 1, 1, 9], [9, 9, 9, 1]),
]
for i, (r, c, kinds, top) in enumerate([(8, 8, "0123", 5), (15, 20, "0123#", 9), (1, 60, "0", 9), (30, 30, "0011#", 3), (25, 40, "012333", 50)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, r, c, kinds, top)))
tests.append(case("h-large-snake", True, snake(199, "2"), [1, 1, 10**4, 1], [1, 1, 10**4, 1], want=2))
big = ["0" * 99 + "1" * 101 for _ in range(200)]
big[0] = "H" + "1" * 199
big[199] = "0" * 199 + "L"
tests.append(case("h-large-open", True, big, [9, 9, 1, 1], [5, 4, 1, 1], want=1))
tests.append(case("h-large-rand", True, *rand(rng, 200, 200, "000123", 30)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", [t["expected"][0] for t in tests])
