"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a model that looks around every cell and lets blocks fall one row at a time."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

class Brute:
    def __init__(self, blocks, k):
        self.g = {(r, c): v for r, row in enumerate(blocks) for c, v in enumerate(row)}
        self.size, self.k = (len(blocks), len(blocks[0])), k

    def reach(self, r, c, dr, dc):
        n = 0
        while self.g.get((r + (n + 1) * dr, c + (n + 1) * dc)) == self.g[r, c]: n += 1
        return n

    def runs(self):
        out = []
        for dr, dc in ((0, 1), (1, 0)):
            for r, c in sorted(self.g, key=lambda p: p if dc else p[::-1]):
                n = self.reach(r, c, dr, dc)
                if self.g[r, c] and not self.reach(r, c, -dr, -dc) and n + 1 >= self.k:
                    out.append([r, c, r + n * dr, c + n * dc])
        return out

    def melt(self):
        gone = [p for p in self.g if self.g[p] and any(
            self.reach(*p, *d) + self.reach(*p, -d[0], -d[1]) + 1 >= self.k for d in ((0, 1), (1, 0)))]
        for p in gone: self.g[p] = 0
        for _ in range(self.size[0]):
            for r in range(self.size[0] - 1, 0, -1):
                for c in range(self.size[1]):
                    if not self.g[r, c]: self.g[r, c], self.g[r - 1, c] = self.g[r - 1, c], 0
        return len(gone)

    def settle(self):
        for rounds in range(self.size[0] * self.size[1] + 1):
            if not self.melt(): return rounds

    def board(self):
        return [[self.g[r, c] for c in range(self.size[1])] for r in range(self.size[0])]


def case(id, hidden, blocks, k, methods, explanation=None):
    wall, model = mod.MeltingBlocks([list(r) for r in blocks], k), Brute(blocks, k)
    got = [getattr(wall, m)() for m in methods]
    assert got == [getattr(model, m)() for m in methods], id
    t = {"id": id, "hidden": hidden, "ctorArgs": [blocks, k], "calls": [{"method": m, "args": []} for m in methods], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, rows, cols, colours):
    return [[rng.randint(1, colours) for _ in range(cols)] for _ in range(rows)]


STEPS = ["runs", "melt", "board", "runs", "melt", "board", "settle", "runs", "board"]
ALL = ["runs", "settle", "board", "melt"]
rng = random.Random(33)
# In every column each pair of halves meets only when everything between them has melted.
nested = [[((min(r, 49 - r) + 1) // 2 + c) % 30 + 1 for c in range(50)] for r in range(50)]
tests = [
    case("s1", False, [[2, 3, 4, 6], [5, 7, 3, 2], [1, 1, 1, 7], [4, 4, 1, 8], [6, 2, 1, 5]], 3, ["runs", "melt", "board", "settle", "board"],
         "Five blocks of colour 1 melt in the first round. Then three blocks of colour 4 are side by side in row 3, and one more round melts them."),
    case("s2", False, [[9, 5, 5, 5, 5], [8, 9, 8, 9, 8]], 3, ["runs", "melt", "board", "melt", "settle"],
         "Four equal blocks are one run. Nothing lies above them, so nothing falls, and the empty cells in row 0 are not a run."),
    case("s3", False, [[3], [6], [6], [3], [3]], 2, ["runs", "settle", "board"],
         "Blocks of colour 6 and the two lowest of colour 3 melt together in the first round. One block is left, and it falls to the floor."),
    case("h-one-block", True, [[4]], 2, ALL),
    case("h-all-equal", True, [[7] * 6 for _ in range(5)], 3, ["runs", "melt", "board", "runs", "settle"]),
    case("h-just-short", True, [[1, 1, 2, 2], [3, 3, 4, 4], [3, 3, 4, 4]], 3, ALL),
    case("h-cross", True, [[2, 3, 1, 4, 5], [3, 2, 1, 5, 4], [1, 1, 1, 1, 1], [4, 5, 1, 2, 3], [5, 4, 1, 3, 2]], 5, STEPS),
    case("h-edges", True, [[1, 1, 1, 2, 3, 3, 3], [2, 4, 5, 6, 5, 4, 2], [2, 5, 4, 6, 4, 5, 2], [2, 8, 8, 6, 8, 8, 2]], 3, STEPS),
    case("h-one-row", True, [[1, 2, 2, 2, 1, 1, 3, 3, 3, 3]], 3, STEPS),
    case("h-one-column", True, [[1], [2], [3], [3], [3], [2], [2], [1], [1]], 3, STEPS),
    case("h-k-too-long", True, [[1] * 5 for _ in range(5)], 6, ALL),
]
for i, (rows, cols, colours, k) in enumerate([(6, 6, 2, 3), (8, 5, 3, 2), (12, 12, 3, 3), (10, 20, 4, 3), (20, 10, 2, 4)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, rows, cols, colours), k, STEPS))
tests.append(case("h-chain", True, nested, 4, ["melt", "settle", "board"]))
tests.append(case("h-large", True, rand(rng, 50, 50, 3), 3, ALL))
tests.append(case("h-large-pairs", True, rand(rng, 50, 50, 8), 2, ALL))
print([t["expected"][1] for t in tests if "chain" in t["id"] or "large" in t["id"]], "rounds")
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
