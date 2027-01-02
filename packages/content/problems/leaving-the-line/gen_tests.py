"""Regenerates tests.json deterministically. The expected lines come from a plain Python list, and the
reference solution is run through the harness against it."""
import json, random, pathlib

here = pathlib.Path(__file__).parent
ns = {}
exec((here / "solution.py").read_text() + "\n" + (here / "harness.py").read_text(), ns)


def case(id, tickets, ops, explanation=None):
    assert len(tickets) <= 2000 and len(ops) <= 500 and all(1 <= t <= 10**9 for t in tickets), id
    line, expected = list(tickets), []
    for name, *args in ops:
        if name == "leave":
            assert 0 <= args[0] < len(line), id
            del line[args[0]]
            expected.append(args[0] + 1)  # the node behind is the one that goes
        elif name == "join":
            assert 1 <= args[0] <= 10**9
            line.append(args[0])
            expected.append(None)
        else:
            expected.append(line + [0])
    check = ns["LineCheck"](list(tickets))
    assert [getattr(check, n)(*a) for n, *a in ops] == expected, id
    t = {"id": id, "hidden": explanation is None, "ctorArgs": [tickets],
         "calls": [{"method": n, "args": a} for n, *a in ops], "expected": expected}
    if explanation:
        t["explanation"] = explanation
    return t


def rand(rng, n, k, show, leaving=0.6):
    size, ops = n, []
    for _ in range(k):
        if size and rng.random() < leaving:
            ops.append(("leave", rng.choice([0, size - 1, rng.randrange(size)])))
            size -= 1
        else:
            ops.append(("join", rng.randint(1, 10**9)))
            size += 1
        if rng.random() < show:
            ops.append(("line",))
    return [rng.randint(1, 10**9) for _ in range(n)], ops[:499] + [("line",)]


L = ("line",)
rng = random.Random(237)
tests = [
    case("s1", [31, 32, 33], [L, ("leave", 2), L, ("join", 34), L],
         "The last person leaves. The node at position 3 is no longer in the line, and the line ends with the end marker as before."),
    case("s2", [5, 6, 7, 8], [("leave", 1), L, ("leave", 0), L],
         "Ticket 6 leaves, then ticket 5. The line starts at the same node as before."),
    case("s3", [9], [("leave", 0), L, ("join", 4), L],
         "The only person leaves, so just the end marker is left. Then somebody joins."),
    case("h-from-the-front", list(range(1, 9)), [x for _ in range(8) for x in (("leave", 0), L)]),
    case("h-from-the-back", list(range(1, 9)), [x for i in range(7, -1, -1) for x in (("leave", i), L)]),
    case("h-same-numbers", [7] * 6, [("leave", 2), L, ("leave", 4), L, ("leave", 0), L]),
    case("h-starts-empty", [], [L, ("join", 3), ("join", 8), L, ("leave", 1), ("leave", 0), L, ("join", 2), L]),
    case("h-random-1", *rand(rng, 5, 60, 0.7)),
    case("h-random-2", *rand(rng, 30, 150, 0.4)),
    case("h-random-3", *rand(rng, 10, 250, 0.2, 0.5)),
    case("h-large", *rand(rng, 2000, 490, 0.01)),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
