"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a simulation that goes through every second and keeps plain lists."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


class Brute:
    def __init__(self, stock, patience, pay_time):
        self.total, self.patience, self.pay_time = stock, patience, pay_time
        self.now = -1
        self.line, self.reserved, self.paid = [], {}, set()  # [buyer, since], buyer -> since

    def hand_out(self, t):
        while self.line and len(self.reserved) + len(self.paid) < self.total:
            self.reserved[self.line.pop(0)[0]] = t

    def tick(self, t):
        while self.now < t:
            self.now += 1
            self.reserved = {b: s for b, s in self.reserved.items() if s + self.pay_time > self.now}
            self.hand_out(self.now)
            self.line = [w for w in self.line if w[1] + self.patience > self.now]
        assert 0 <= self.inStock(t) <= self.total

    def status(self, t, b):
        if b in self.paid: return "paid"
        if b in self.reserved: return "reserved"
        return "waiting" if b in [w[0] for w in self.line] else "none"

    def join(self, t, b):
        if self.status(t, b) != "none": return False
        self.line.append([b, t]); self.hand_out(t)
        return True

    def pay(self, t, b):
        if b not in self.reserved: return False
        del self.reserved[b]; self.paid.add(b)
        return True

    def leave(self, t, b):
        if self.status(t, b) in ("none", "paid"): return False
        self.reserved.pop(b, None)
        self.line = [w for w in self.line if w[0] != b]
        self.hand_out(t)
        return True

    def inStock(self, t):
        return self.total - len(self.reserved) - len(self.paid)


def case(id, hidden, ctor, calls, explanation=None):
    assert 1 <= ctor[0] <= 10**5 and all(1 <= c <= 10**9 for c in ctor[1:]) and len(calls) <= 10**5
    times = [a[0] for _, a in calls]
    assert times == sorted(times) and 0 <= times[0] and times[-1] <= 10**9
    sale = mod.TentSale(*ctor)
    got = [getattr(sale, m)(*a) for m, a in calls]
    if times[-1] <= 3000 and len(calls) <= 1500:
        brute = Brute(*ctor)
        for (m, a), g in zip(calls, got):
            brute.tick(a[0])
            want = getattr(brute, m)(*a)
            assert want == g, (id, m, a, g, want)
    t = {"id": id, "hidden": hidden, "ctorArgs": ctor, "calls": [{"method": m, "args": a} for m, a in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, buyers, step, pays=0.1):
    t, calls = 0, []
    for _ in range(n):
        t += rng.choice((0, 0, 1, rng.randint(0, step)))
        m = rng.choices(["join", "pay", "leave", "status", "inStock"], [5, 10 * pays, 1, 2, 0.7])[0]
        calls.append([m, [t] if m == "inStock" else [t, rng.randrange(buyers)]])
    return calls


J, P, L, S, K = "join", "pay", "leave", "status", "inStock"
rng = random.Random(11)
for _ in range(1500):  # more cross-checks than there are tests
    case("", True, [rng.randint(1, 3), rng.randint(1, 8), rng.randint(1, 8)], rand(rng, 40, 6, rng.choice((2, 5, 20))))

tests = [
    case("s1", False, [1, 5, 10],
         [[J, [0, 7]], [J, [4, 8]], [J, [6, 9]], [S, [9, 8]], [P, [10, 7]], [S, [10, 9]], [J, [12, 7]], [P, [19, 9]], [S, [19, 7]], [K, [30]]],
         "Buyer 7 does not pay before 10. By then buyer 8 has given up, so the tent goes to buyer 9, who pays one second before the deadline."),
    case("s2", False, [2, 100, 50], [[J, [0, 1]], [J, [0, 2]], [J, [1, 3]], [L, [5, 1]], [S, [5, 3]], [P, [54, 3]], [L, [60, 3]], [K, [60]]],
         "Buyer 1 leaves at 5 and buyer 3 gets that tent until 55. Buyer 2 did not pay, so one tent is in stock at the end. Buyer 3 has paid and cannot give the tent back."),
    case("s3", False, [1, 10, 10], [[J, [0, 1]], [J, [0, 2]], [J, [3, 3]], [S, [10, 2]], [S, [13, 3]], [S, [20, 2]], [K, [20]]],
         "The tent goes back at 10, exactly when the patience of buyer 2 ends, and still goes to them. Buyer 3 gives up at 13, so the tent is in stock from 20 on."),
    case("h-same-time", True, [1, 1, 1], [[J, [5, 1]], [J, [5, 2]], [J, [5, 3]], [S, [6, 1]], [S, [6, 2]], [S, [6, 3]], [J, [6, 1]], [S, [7, 1]], [S, [8, 1]], [K, [8]]]),
    case("h-long-silence", True, [1, 100, 10], [[J, [i, i]] for i in range(12)] + [[S, [65, i]] for i in range(12)] + [[P, [69, 6]], [P, [69, 7]], [K, [500]], [J, [500, 3]]]),
    case("h-silence-and-give-up", True, [1, 25, 10], [[J, [0, i]] for i in range(8)] + [[S, [29, i]] for i in range(8)] + [[S, [30, 2]], [K, [30]]]),
    case("h-leave-and-rejoin", True, [1, 20, 30], [[J, [0, 1]], [J, [1, 2]], [J, [2, 3]], [L, [3, 2]], [J, [4, 2]], [L, [5, 1]], [S, [5, 2]], [S, [5, 3]], [L, [6, 3]], [S, [6, 2]], [S, [35, 2]], [S, [36, 2]], [K, [36]]]),
    case("h-old-reservation", True, [1, 50, 10], [[J, [0, 1]], [L, [4, 1]], [J, [5, 1]], [J, [6, 2]], [S, [10, 1]], [S, [14, 1]], [S, [15, 1]], [S, [15, 2]], [P, [16, 2]], [K, [40]]]),
    case("h-old-place", True, [1, 10, 100], [[J, [0, 1]], [J, [1, 2]], [L, [3, 2]], [J, [4, 2]], [S, [11, 2]], [S, [13, 2]], [S, [14, 2]]]),
    case("h-paid-stays-paid", True, [1, 10, 5], [[J, [0, 1]], [P, [4, 1]], [P, [4, 1]], [J, [4, 1]], [L, [4, 1]], [J, [5, 2]], [S, [6, 1]], [S, [14, 2]], [S, [15, 2]], [K, [20]]]),
    case("h-many-tents", True, [3, 4, 6], [[J, [0, i]] for i in range(8)] + [[K, [5]], [K, [6]], [J, [6, 3]], [S, [6, 7]], [L, [6, 3]], [K, [7]]]),
    case("h-far-times", True, [1, 10**9, 10**9], [[J, [0, 1]], [J, [10**9 - 1, 2]], [S, [10**9 - 1, 2]], [P, [10**9, 1]], [S, [10**9, 2]], [J, [10**9, 10**9]], [S, [10**9, 10**9]]]),
]
for i, (stock, patience, pay, n, buyers, step) in enumerate([(2, 6, 9, 150, 8, 6), (1, 30, 7, 300, 12, 15), (5, 12, 20, 700, 40, 4), (3, 40, 11, 400, 25, 12)]):
    tests.append(case(f"h-rand-{i}", True, [stock, patience, pay], rand(rng, n, buyers, step)))
tests.append(case("h-large-line", True, [1, 10**9, 5000], [[J, [i, i]] for i in range(2500)] + [[L, [2500, i]] for i in range(2498, 0, -1)] + [[S, [5000, 2499]], [P, [5001, 2499]]]))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
