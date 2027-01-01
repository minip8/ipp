"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a search that plays every choice of three crates on a real quay."""
import itertools, json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(crates, room):
    quay, queue = crates[:room], crates[room:]
    most = 0
    for pick in itertools.combinations(range(len(quay)), 3):
        if sum(quay[i] for i in pick) == 15:
            left = [w for i, w in enumerate(quay) if i not in pick]
            most = max(most, 1 + brute(left + queue, room))
    return most


def case(id, hidden, crates, room, explanation=None):
    assert max(map(crates.count, crates)) <= 4 and len(crates) <= 36, id
    got = mod.Solution().mostBoats(list(crates), room)
    if len(crates) <= 13: assert got == brute(crates, room), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "mostBoats", "args": [crates, room]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def deck(rng, n):
    return rng.sample([w for w in range(1, 10) for _ in range(4)], n)


rng = random.Random(15)
for _ in range(1500):
    crates, room = deck(rng, rng.randint(1, 13)), rng.randint(3, 9)
    assert mod.Solution().mostBoats(list(crates), room) == brute(crates, room), (crates, room)

# Chosen because no order clears them, so the search cannot stop early, and because there are
# more than 300 million sequences of boats.
STUCK = [
    ([3, 8, 1, 4, 2, 9, 5, 7, 1, 4, 2, 3, 2, 2, 6, 8, 6, 1, 3, 6, 5, 1, 9, 8, 7, 4, 3, 5, 5, 4, 9, 7, 7, 6], 34),
    ([7, 7, 8, 6, 4, 5, 7, 2, 3, 6, 2, 2, 9, 1, 3, 4, 4, 8, 7, 3, 4, 1, 5, 9, 5, 3, 8, 1, 6, 9, 8, 9, 6, 5], 20),
    ([5, 4, 4, 6, 9, 3, 8, 7, 7, 5, 9, 7, 6, 5, 1, 4, 1, 2, 2, 9, 1, 6, 3, 4, 8, 8, 2, 1, 3, 6, 3, 2, 7, 5], 20),
]
tests = [
    case("s1", False, [3, 4, 6, 8, 5, 2, 7, 3], 5, "Send 3, 4, 8 and then 6, 2, 7. Starting with 4, 6, 5 would leave 3, 8, 2, 7, 3, from which no boat can leave."),
    case("s2", False, [9, 7, 8, 6, 9, 8], 6, "Even the three lightest crates, 6, 7 and 8, weigh 21 tonnes together."),
    case("s3", False, [5, 5, 5, 1, 6, 8, 9, 9, 1, 5], 3, "There is never a choice: 5, 5, 5 leaves, then 1, 6, 8. The quay then holds 9, 9, 1, which add up to 19, and the last crate finds no room."),
    case("h-one-crate", True, [9], 3),
    case("h-two-make-fifteen", True, [7, 8], 5),
    case("h-pairs-needed", True, [3, 6, 9, 9], 4),
    case("h-room-to-spare", True, [1, 5, 9, 2, 5, 8], 36),
    case("h-partial-refill", True, [7, 7, 1, 2, 9, 4, 5], 4),
    case("h-blocked-quay", True, [9, 9, 9, 8, 8, 8, 1, 5, 2, 4, 5, 5, 5, 6], 6),
    case("h-sorted", True, [w for w in range(1, 10) for _ in range(4)], 16),
    case("h-heavy-first", True, [w for w in range(9, 0, -1) for _ in range(4)], 20),
]
for i, (n, room) in enumerate([(12, 6), (20, 8), (30, 9), (36, 9), (36, 12), (36, 16)]):
    tests.append(case(f"h-rand-{i}", True, deck(rng, n), room))
for i, (crates, room) in enumerate(STUCK): tests.append(case(f"h-stuck-{i}", True, crates, room))
tests.append(case("h-large", True, deck(rng, 36), 36))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
