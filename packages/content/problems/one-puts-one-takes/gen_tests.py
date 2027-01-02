"""Writes tests.json for one-puts-one-takes. The expected values come from a plain queue. Run: python3 gen_tests.py"""
import json
import os
import random


def case(cid, capacity, calls, explanation=None):
    assert 1 <= capacity <= 1000
    queue = []
    expected = []
    items = 0
    for i, (m, *args) in enumerate(calls):
        if m == "push":
            items += 1
            out = len(queue) < capacity
            if out:
                queue.append(args[0])
        elif m == "pop":
            out = queue.pop(0) if queue else -1
        elif m == "refused":
            assert len(queue) == capacity
            out = args[0]
        elif m == "alive":
            out = len(queue)
        elif m == "transfer":
            items += args[0]
            out = [args[0], 0]
        else:
            assert m == "allocations" or (m == "destroy" and i == len(calls) - 1)
            out = 0
        expected.append(out)
    assert items <= 20000
    t = {
        "id": cid,
        "hidden": explanation is None,
        "ctorArgs": [capacity],
        "calls": [{"method": m, "args": args} for m, *args in calls],
        "expected": expected,
    }
    if explanation:
        t["explanation"] = explanation
    return t


def push(*items):
    return [("push", v) for v in items]


POP, ALIVE, ALLOCATIONS, DESTROY = ("pop",), ("alive",), ("allocations",), ("destroy",)


def mixed(seed, n, p):
    rng = random.Random(seed)
    return [rng.choices([("push", i), POP, ALIVE], [p, 1 - p, 0.05])[0] for i in range(n)]


tests = [
    case("s1-one-thread", 2, push(5, 6) + [("refused", 7), POP, ALIVE] + push(7) + [DESTROY],
         "Two items fit. The third is refused and stays with the caller. After one pop there is room again, and the destructor destroys the last two."),
    case("s2-two-threads", 4, [("transfer", 500)],
         "All 500 items arrive in order, and none exists after the queue has been destroyed."),
    case("s3-no-memory", 3, push(1, 2, 3) + [POP, POP, POP, POP, ALIVE, ALLOCATIONS],
         "The items come out in order, and then there is none left. Nothing stays alive in the queue, and no call allocated memory."),
    case("one-place", 1, push(1, 2) + [("refused", 3), ALIVE, POP, POP] + push(4) + [ALIVE, POP, ALIVE] + push(5) + [DESTROY]),
    case("round-and-round", 3, [c for i in range(50) for c in (*push(2 * i, 2 * i + 1), ALIVE, POP, POP, ALIVE)] + [ALLOCATIONS, DESTROY]),
    case("refused-often", 2, push(1, 2) + [("refused", i) for i in range(20)] + [ALIVE, POP, POP, POP, DESTROY]),
    case("destroyed-full-after-a-turn", 5, push(1, 2, 3, 4) + [POP, POP, POP] + push(5, 6, 7, 8, 9) + [ALIVE, DESTROY]),
    case("destroyed-empty", 7, [POP, DESTROY]),
    case("random-mostly-full", 7, mixed(1, 1500, 0.6) + [ALLOCATIONS, DESTROY]),
    case("random-mostly-empty", 4, mixed(2, 1500, 0.45) + [ALLOCATIONS, DESTROY]),
    case("not-a-power-of-two", 1000, push(*range(1001)) + [POP] * 600 + push(*range(700)) + [ALIVE, DESTROY]),
    case("threads-one-place", 1, [("transfer", 6000)]),
    case("threads-three-places", 3, [("transfer", 15000)]),
    case("threads-large", 1000, [("transfer", 20000)]),
]

with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "tests.json"), "w") as f:
    f.write("[\n" + ",\n".join(json.dumps(t, separators=(",", ":")) for t in tests) + "\n]\n")
print(len(tests), "tests")
