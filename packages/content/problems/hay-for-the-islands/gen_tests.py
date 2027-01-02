"""Writes tests.json for hay-for-the-islands. slow() replays the whole history for every answer and loads one bale at a
time on the small cases; solution.py must agree. Run: python3 gen_tests.py"""
import json
import pathlib
import random

from solution import Harbour

here = pathlib.Path(__file__).parent
rng = random.Random(705)


class Model:
    """Keeps only the boats and the list of bookings. Room is always counted again."""

    def __init__(self, by_bale):
        self.boats, self.booked, self.by_bale = {}, {}, by_bale

    def addBoat(self, n, departure, capacity):
        self.boats[n] = (departure, capacity)

    def free(self, n):
        return self.boats[n][1] - sum(b for parts in self.booked.values() for m, b in parts if m == n)

    def processOrder(self, order, ready, latest, bales):
        usable = sorted((d, n) for n, (d, _) in self.boats.items() if ready <= d <= latest)
        room = {n: self.free(n) for _, n in usable}
        if bales <= 0 or sum(room.values()) < bales:
            return []
        took = {}
        if self.by_bale:
            for _ in range(bales):
                n = next(n for _, n in usable if room[n] > 0)
                room[n] -= 1
                took[n] = took.get(n, 0) + 1
        else:
            for i, (_, n) in enumerate(usable):
                before = sum(room[m] for _, m in usable[:i])
                part = max(0, min(room[n], bales - before))
                if part:
                    took[n] = part
        self.booked[order] = [[n, b] for n, b in took.items()]
        return self.booked[order]

    def cancel(self, order):
        return self.booked.pop(order, None) is not None

    def orders(self, n):
        return sorted(o for o, parts in self.booked.items() if n in [m for m, _ in parts])


def case(cid, calls, explanation=None, by_bale=False):
    assert len(calls) <= 1000
    boats = [a[0] for n, *a in calls if n == "addBoat"]
    numbers = [a[0] for n, *a in calls if n == "processOrder"]
    assert len(set(boats)) == len(boats) and len(set(numbers)) == len(numbers)
    model, real, expected = Model(by_bale), Harbour(), []
    for name, *args in calls:
        if name == "addBoat":
            assert 0 <= args[1] <= 10**9 and 1 <= args[2] <= 10**9
        if name == "processOrder":
            assert all(0 <= t <= 10**9 for t in args[1:3]) and -10 <= args[3] <= 2 * 10**9
        want, got = getattr(model, name)(*args), getattr(real, name)(*args)
        assert want == got, (cid, name, args, want, got)
        expected.append(json.loads(json.dumps(want)))
    t = {"id": cid, "hidden": explanation is None, "ctorArgs": [],
         "calls": [{"method": n, "args": a} for n, *a in calls], "expected": expected}
    if explanation:
        t["explanation"] = explanation
    return t


def rand_case(cid, n, boats, times, capacity, size, by_bale=False):
    numbers = rng.sample(range(1, 3 * boats), boats)
    early = max(1, boats // 2)
    calls = [("addBoat", b, rng.randint(0, times), rng.randint(1, capacity)) for b in numbers]
    there, waiting, order = numbers[:early], calls[early:], 0
    calls = calls[:early]
    while len(calls) < n:
        r = rng.random()
        if r < 0.1 and waiting:
            calls.append(waiting.pop())
            there.append(calls[-1][1])
        elif r < 0.55:
            order += 1
            ready = rng.randint(0, times)
            calls.append(("processOrder", order, ready, min(times, max(0, ready + rng.randint(-1, times // 2))),
                          rng.randint(0 if rng.random() < 0.2 else 1, size)))
        elif r < 0.75:
            calls.append(("cancel", rng.randint(1, order + 1)))
        else:
            calls.append((rng.choice(["free", "orders"]), rng.choice(there)))
    return case(cid, calls, by_bale=by_bale)


for _ in range(1500):
    rand_case("x", 40, rng.randint(1, 5), rng.randint(1, 6), 6, 12, True)

A, O, C, F, L = "addBoat", "processOrder", "cancel", "free", "orders"
tests = [
    case("s1-split", [(A, 1, 30, 10), (A, 2, 20, 5), (O, 7, 20, 30, 12), (O, 8, 20, 30, 4), (F, 1), (F, 2), (C, 7), (F, 1)],
         "Boat 2 leaves exactly when order 7 is ready and takes 5 bales, and boat 1 takes the other 7. Order 8 does not fit in the 3 places left, so it is refused."),
    case("s2-same-time", [(A, 5, 60, 4), (A, 3, 60, 4), (A, 4, 61, 4), (O, 1, 50, 60, 6), (L, 3), (L, 5), (O, 2, 50, 60, 3), (F, 5),
                          (O, 3, 50, 61, 3)],
         "Boats 3 and 5 leave at the same time, so boat 3 is filled first. Order 2 needs 3 places, but boat 5 has only 2 left and boat 4 leaves too late. Order 3 may use boat 4 as well."),
    case("s3-cancel", [(A, 1, 10, 8), (O, 1, 0, 10, 5), (C, 1), (C, 1), (L, 1), (F, 1), (O, 2, 0, 10, 9), (C, 2), (O, 3, 0, 10, 8)],
         "Order 1 is taken off once; the second cancel finds nothing. Order 2 is larger than the boat and is refused, so it cannot be cancelled. Order 3 fills the boat."),
    case("empty-orders", [(A, 1, 10, 8), (O, 1, 0, 20, 0), (C, 1), (O, 2, 0, 20, -3), (C, 2), (F, 1), (O, 3, 11, 9, 2), (O, 4, 10, 10, 2),
                          (L, 1)]),
    case("no-boats", [(O, 1, 0, 10**9, 1), (C, 1), (C, 2), (A, 1, 0, 1), (O, 3, 0, 0, 1), (O, 4, 0, 0, 1)]),
    case("refused-changes-nothing", [(A, 1, 1, 3), (A, 2, 2, 3), (A, 3, 3, 3), (O, 1, 1, 3, 10), (F, 1), (F, 2), (F, 3), (O, 2, 2, 3, 6),
                                     (O, 3, 1, 3, 4), (F, 1), (O, 4, 1, 3, 3), (L, 1), (L, 2)]),
    case("late-boat-goes-in-between", [(A, 9, 50, 2), (A, 8, 30, 2), (O, 1, 0, 99, 3), (A, 7, 40, 2), (A, 6, 50, 2), (O, 2, 0, 99, 4),
                                       (O, 3, 0, 99, 1), (C, 1), (O, 4, 0, 99, 3), (L, 9), (L, 8)]),
    case("large-numbers", [(A, 1, 0, 10**9), (A, 2, 10**9, 10**9), (A, 3, 5, 10**9), (A, 4, 5, 10**9), (O, 1, 0, 10**9, 2 * 10**9),
                           (O, 2, 0, 10**9, 2 * 10**9), (O, 3, 0, 10**9, 1), (C, 1), (O, 4, 0, 10**9, 2 * 10**9), (F, 2)]),
    rand_case("random-one-boat", 120, 1, 3, 20, 8),
    rand_case("random-few-times", 400, 12, 4, 20, 25),
    rand_case("random-few-boats", 400, 6, 50, 30, 20),
    rand_case("random-more-boats", 800, 60, 100, 50, 120),
    rand_case("large", 1000, 300, 10**9, 10**9, 2 * 10**9),
]
(here / "tests.json").write_text("[\n" + ",\n".join(json.dumps(t, separators=(",", ":")) for t in tests) + "\n]\n")
print(len(tests), "tests")
