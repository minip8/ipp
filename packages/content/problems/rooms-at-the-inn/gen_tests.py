"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a table of who sleeps where on each night."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(rooms, calls):
    guest, details, out = {}, [None], []  # (room, night) -> booking
    for name, *a in calls:
        if name == "freeRooms":
            out.append([r for r in range(1, rooms + 1) if not any((r, n) in guest for n in range(*a))])
        elif name == "book":
            nights = [(a[0], n) for n in range(a[1], a[2])]
            if any(n in guest for n in nights): out.append(0); continue
            guest.update((n, len(details)) for n in nights)
            out.append(len(details)); details.append(a)
        else:
            known = a[0] < len(details) and details[a[0]] is not None
            if name == "lookUp": out.append(details[a[0]] if known else [])
            else:
                out.append(known)
                if known:
                    details[a[0]] = None
                    guest = {k: b for k, b in guest.items() if b != a[0]}
    return out


def case(id, hidden, rooms, calls, explanation=None):
    o = mod.Inn(rooms)
    got = [getattr(o, name)(*a) for name, *a in calls]
    if max(c[-1] for c in calls if c[0] in ("book", "freeRooms")) <= 2000: assert got == brute(rooms, calls), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [rooms], "calls": [{"method": name, "args": a} for name, *a in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, rooms, span, longest, weights):
    """weights: book, freeRooms, lookUp, cancel"""
    calls, tried = [], 0
    for _ in range(n):
        name = rng.choices(["book", "freeRooms", "lookUp", "cancel"], weights)[0]
        arrive = rng.randint(0, span - longest); leave = arrive + rng.randint(1, longest)
        if name == "book": tried += 1; calls.append((name, rng.randint(1, rooms), arrive, leave))
        elif name == "freeRooms": calls.append((name, arrive, leave))
        else: calls.append((name, rng.randint(0, tried // 2 + 2)))
    return rooms, calls


rng = random.Random(23)
B, F, L, C = "book", "freeRooms", "lookUp", "cancel"
E9 = 10**9
tests = [
    case("s1", False, 3, [(B, 2, 10, 14), (B, 2, 14, 16), (B, 2, 13, 15), (F, 12, 15), (C, 1), (C, 1), (F, 10, 14), (L, 1), (L, 2)],
         "Room 2 is taken on nights 10 to 15 until booking 1 is cancelled, which frees nights 10 to 13. Booking 2 keeps nights 14 and 15."),
    case("s2", False, 1, [(B, 1, 5, 8), (B, 1, 4, 9), (B, 1, 6, 7), (B, 1, 3, 5), (B, 1, 8, 9), (F, 3, 9), (F, 9, 10)],
         "The stays 4 to 9 and 6 to 7 both share night 6 with the first booking. The stays 3 to 5 and 8 to 9 only touch it. Refused bookings use up no number."),
    case("s3", False, 2, [(B, 1, 0, 3), (C, 1), (B, 1, 1, 2), (L, 1), (L, 2), (C, 7), (L, 0)],
         "Number 1 is not used again after the cancellation, so the second booking is number 2. Bookings 0 and 7 never existed."),
    case("h-nothing-booked", True, 4, [(L, 1), (C, 1), (F, 0, E9), (L, E9), (C, 0)]),
    case("h-surrounds", True, 1, [(B, 1, 10, 11), (B, 1, 20, 21), (B, 1, 5, 30), (B, 1, 11, 20), (B, 1, 0, 10), (F, 21, 22), (F, 20, 22), (F, 0, 1)]),
    case("h-gap-after-cancel", True, 1, [(B, 1, 0, 10), (B, 1, 10, 20), (B, 1, 20, 30), (C, 2), (B, 1, 9, 20), (B, 1, 10, 21), (B, 1, 12, 15), (B, 1, 10, 12), (B, 1, 15, 20), (F, 0, 30), (C, 4), (L, 4), (F, 12, 15)]),
    case("h-long-stays", True, 2, [(B, 1, 0, E9), (B, 2, E9 - 1, E9), (F, 0, E9 - 1), (F, 0, E9), (C, 1), (F, 0, E9), (B, 1, 1, E9 - 1), (F, 0, 1), (F, 0, 2), (L, 3)]),
    case("h-short-stay-before-long-gap", True, 1, [(B, 1, 1, 2), (B, 1, 100, 200), (B, 1, 3, 4), (F, 4, 100), (F, 4, 101), (F, 2, 3), (F, 2, 4)]),
]
for i, a in enumerate([(40, 2, 20, 6, (4, 3, 1, 2)), (200, 3, 60, 10, (5, 3, 1, 2)), (400, 5, 200, 8, (6, 2, 1, 2)), (500, 1, 1000, 12, (8, 2, 1, 1)), (500, 12, 2000, 300, (5, 2, 1, 2))]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests.append(case("h-large", True, *rand(rng, 800, 100, E9, 10**8, (8, 1, 1, 1))))
tests.append(case("h-large-one-room", True, *rand(rng, 1300, 1, E9, 10**5, (12, 4, 1, 1))))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
