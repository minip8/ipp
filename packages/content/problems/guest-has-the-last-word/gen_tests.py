"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against one dictionary per level, laid over each other from the lowest rank to the highest."""
import itertools, json, random, re, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

NAMES = {"c": "create", "u": "update", "d": "remove", "r": "read", "l": "listAll"}


def brute(levels, ranks, ops):
    own, out = {level: {} for level in levels}, []
    for op, *args in ops:
        if op in "rl":
            merged = {}
            for _, level in sorted(zip(ranks, levels)): merged.update(own[level])
            out.append(merged.get(args[0], "") if op == "r" else [[k, merged[k]] for k in sorted(merged)])
            continue
        mine, key = own[args[0]], args[1]
        out.append((key in mine) != (op == "c"))
        if out[-1]:
            if op == "d": mine.pop(key)
            else: mine[key] = args[2]
    return out


def case(id, hidden, levels, ranks, ops, explanation=None, check=True):
    assert 1 <= len(levels) == len(ranks) <= 10**4 and len(set(levels)) == len(levels) and len(set(ranks)) == len(ranks), id
    assert all(1 <= r <= 10**9 for r in ranks) and len(ops) <= 2 * 10**4, id
    assert all(re.fullmatch("[a-z0-9]{1,10}", s) for s in levels + [a for op in ops for a in op[1:]]), id
    assert all(op[1] in levels for op in ops if op[0] in "cud"), id
    o = mod.RoomSettings(list(levels), list(ranks))
    got = [getattr(o, NAMES[op])(*args) for op, *args in ops]
    assert sum(len(g) for g, op in zip(got, ops) if op[0] == "l") <= 10**5, id
    if check: assert got == brute(levels, ranks, ops), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [levels, ranks], "calls": [{"method": NAMES[op], "args": args} for op, *args in ops], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, keys, count, weights="cccuudddrrrl"):
    levels = [f"v{i}" for i in range(n)]
    ops = []
    for _ in range(count):
        op, level, key = rng.choice(weights), rng.choice(levels), f"k{rng.randrange(keys)}"
        ops.append({"l": (op,), "r": (op, key), "d": (op, level, key)}.get(op, (op, level, key, str(rng.randrange(1000)))))
    return levels, rng.sample(range(1, 3 * n + 1), n), ops


def many_levels(rng, n, rounds):
    """One key, set only at the lowest levels, is listed and read over and over while its winner is removed."""
    names = ["".join(p) for p in itertools.product("abcdefghijklmnopqrstuvwxyz", repeat=3)]
    levels, ranks = rng.sample(names, n), rng.sample(range(1, 10**4), n)
    lowest = [level for _, level in sorted(zip(ranks, levels))[:rounds]]
    ops = [("c", level, "heat", str(i)) for i, level in enumerate(lowest)]
    for level in reversed(lowest):
        ops += [("l",)] * 20 + [("r", "heat"), ("r", "fan"), ("d", level, "heat")]
    return levels, ranks, ops


rng = random.Random(33)
trio = ["hotel", "guest", "floor"], [1, 9, 4]
tests = [
    case("s1", False, *trio, [("c", "hotel", "heat", "19"), ("c", "guest", "heat", "22"), ("c", "floor", "heat", "20"), ("c", "floor", "blinds", "up"),
                              ("r", "heat"), ("l",), ("c", "guest", "heat", "23"), ("d", "guest", "heat"), ("r", "heat"), ("u", "guest", "heat", "23")],
         "The guest level has the highest rank, 9, so 22 wins. Without it the floor level, rank 4, wins with 20. Updating a key that the guest level no longer has is refused."),
    case("s2", False, ["house", "night"], [5, 2], [("c", "house", "tv", "en"), ("c", "night", "tv", "fr"), ("u", "night", "tv", "de"), ("r", "tv"), ("d", "house", "tv"), ("r", "tv")],
         "The night level has the lower rank, so changing its value shows only after the house level has lost the key."),
    case("s3", False, ["only"], [7], [("l",), ("r", "fan"), ("c", "only", "fan", "on"), ("c", "only", "bar2", "shut"), ("c", "only", "bar10", "open"), ("l",), ("d", "only", "fan"), ("d", "only", "fan"), ("r", "fan")],
         "Keys are sorted as strings, so bar10 comes before bar2. After the only level has lost fan, nobody has it: removing it again fails and reading it gives an empty string."),
    case("h-recreate", True, *trio, [("c", "guest", "a", "1"), ("c", "hotel", "a", "2"), ("d", "guest", "a"), ("c", "guest", "a", "3"), ("r", "a"), ("d", "guest", "a"), ("r", "a"),
                                     ("c", "floor", "a", "4"), ("r", "a"), ("d", "floor", "a"), ("d", "hotel", "a"), ("r", "a"), ("l",), ("c", "hotel", "a", "5"), ("l",)]),
    case("h-refused-changes-nothing", True, *trio, [("u", "floor", "a", "1"), ("r", "a"), ("l",), ("d", "floor", "a"), ("l",), ("c", "floor", "a", "2"), ("c", "floor", "a", "3"), ("r", "a"),
                                                    ("u", "guest", "a", "4"), ("d", "hotel", "a"), ("l",)]),
    case("h-remove-loser", True, *trio, [("c", "guest", "a", "1"), ("c", "floor", "a", "2"), ("c", "hotel", "a", "3"), ("d", "floor", "a"), ("r", "a"), ("d", "guest", "a"), ("r", "a")]),
    case("h-same-words", True, ["a", "b"], [10**9, 1], [("c", "b", "a", "b"), ("c", "b", "b", "a"), ("c", "a", "b", "b"), ("l",), ("d", "a", "b"), ("l",)]),
]
for i, a in enumerate([(2, 2, 40), (4, 3, 120), (10, 4, 300), (30, 12, 200, "ccccuddrrrrl"), (5, 40, 150), (100, 3, 200)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
levels, ranks, ops = rand(rng, 20, 60, 200, "cccccu")
tests.append(case("h-long-list", True, levels, ranks, ops + [("l",)] * 3))
tests.append(case("h-many-levels", True, *many_levels(rng, 6000, 75), check=False))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
