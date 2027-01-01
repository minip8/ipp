"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a model that keeps no balances: it works every answer out again from a list of facts."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


class Facts:
    def __init__(self, hold): self.hold, self.opened, self.into, self.deposits, self.offers = hold, [], {}, [], []
    def now(self, id):
        while id in self.into: id = self.into[id]
        return id
    def live(self, id): return id in self.opened and id not in self.into
    def worth(self, id, at):
        total = sum(a for t, i, a in self.deposits if self.now(i) == id and t <= at)
        for t, s, r, a, taken in self.offers:
            if self.now(s) == id and t <= at: total -= a
            if self.now(s) == id and taken is None and t + self.hold <= at: total += a
            if self.now(r) == id and taken is not None and taken <= at: total += a
        return total
    def open(self, time, id):
        if id in self.opened: return False
        self.opened.append(id); return True
    def deposit(self, time, id, amount):
        if not self.live(id): return -1
        self.deposits.append((time, id, amount)); return self.worth(id, time)
    def mostActive(self, time, k):
        ids = sorted(i for i in self.opened if self.live(i))
        score = lambda id: sum(a for _, i, a in self.deposits if self.now(i) == id) + sum(
            a * ((self.now(s) == id) + (self.now(r) == id)) for _, s, r, a, taken in self.offers if taken is not None)
        return sorted(ids, key=score, reverse=True)[:k]
    def offer(self, time, sender, receiver, amount):
        if not (self.live(sender) and self.live(receiver) and sender != receiver and self.worth(sender, time) >= amount): return -1
        self.offers.append([time, sender, receiver, amount, None]); return len(self.offers)
    def accept(self, time, id, number):
        if number > len(self.offers): return False
        o = self.offers[number - 1]
        if o[4] is not None or time >= o[0] + self.hold or self.now(o[2]) != id: return False
        o[4] = time; return True
    def merge(self, time, keep, gone):
        if not (self.live(keep) and self.live(gone) and keep != gone): return False
        self.into[gone] = keep; return True
    def balanceAt(self, time, id, at): return self.worth(id, at) if self.live(id) else -1


def case(id, hidden, hold, calls, explanation=None):
    times = [c[1] for c in calls]
    assert all(a < b for a, b in zip(times, times[1:])) and len(calls) <= 3000, id
    book = mod.CreditBook(hold)
    got = [getattr(book, name)(*args) for name, *args in calls]
    if len(calls) <= 1000:
        facts = Facts(hold)
        for c, g in zip(calls, got): assert getattr(facts, c[0])(*c[1:]) == g, (id, c, g)
    t = {"id": id, "hidden": hidden, "ctorArgs": [hold], "calls": [{"method": name, "args": args} for name, *args in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, hold, ids, gap, most, weights):
    """Random calls, most of them about accounts and offers that exist."""
    book, time, calls = mod.CreditBook(hold), 0, []
    for _ in range(n):
        time += rng.randint(1, gap)
        live = list(book.accounts) if rng.random() < 0.95 and book.accounts else range(1, ids + 1)
        name = rng.choices(["open", "deposit", "mostActive", "offer", "accept", "merge", "balanceAt"], weights)[0]
        if name == "open": args = [rng.randint(1, ids)]
        elif name == "deposit": args = [rng.choice(live), rng.randint(1, most)]
        elif name == "mostActive": args = [rng.randint(1, 6)]
        elif name == "offer": args = [rng.choice(live), rng.choice(live), rng.randint(1, most)]
        elif name == "accept":
            number = max(1, len(book.offers) - rng.randint(-1, 5))
            right = number <= len(book.offers) and rng.random() < 0.8
            args = [book.offers[number - 1].receiver if right else rng.choice(live), number]
        elif name == "merge": args = [rng.choice(live), rng.choice(live)]
        else: args = [rng.choice(live), rng.randint(max(0, time - 6 * hold), time) if rng.random() < 0.7 else rng.randint(0, time)]
        calls.append((name, time, *args))
        getattr(book, name)(time, *args)
    return calls


rng = random.Random(375)
MIX = [2, 5, 2, 6, 5, 1, 4]
for _ in range(1500): case("check", True, 9, rand(rng, 40, 9, 5, 3, 20, MIX))

B = 10**9
tests = [
    case("s1", False, 100, [("open", 1, 4), ("open", 2, 3), ("open", 3, 4), ("deposit", 4, 4, 50), ("deposit", 5, 9, 50), ("open", 6, 7), ("deposit", 7, 3, 50), ("mostActive", 8, 2), ("deposit", 9, 7, 51), ("mostActive", 10, 9)],
         "Parts 1 and 2. Accounts 3 and 4 both have 50, so the smaller id comes first. With 51, account 7 leads, and all three are returned because there are only three."),
    case("s2", False, 10, [("open", 1, 1), ("open", 2, 2), ("deposit", 3, 1, 80), ("offer", 4, 1, 2, 50), ("offer", 5, 1, 2, 40), ("offer", 6, 1, 2, 30), ("accept", 7, 1, 2), ("accept", 8, 2, 2), ("offer", 14, 1, 2, 45), ("accept", 15, 2, 1), ("mostActive", 16, 2), ("deposit", 17, 2, 1)],
         "The offer of 40 fails because only 30 credits are left, so the offer of 30 gets number 2. Only its receiver can accept it. At 14 the first offer expires and its 50 credits are back in time for the offer of 45."),
    case("s3", False, 10, [("open", 1, 5), ("open", 2, 8), ("deposit", 3, 5, 100), ("offer", 4, 5, 8, 60), ("deposit", 5, 5, 1), ("accept", 7, 8, 1), ("mostActive", 8, 2), ("offer", 9, 5, 8, 30), ("accept", 19, 8, 2), ("balanceAt", 20, 5, 18), ("balanceAt", 21, 5, 19), ("merge", 22, 8, 5), ("balanceAt", 23, 8, 22), ("balanceAt", 24, 8, 6), ("deposit", 25, 5, 10)],
         "All four parts, as in the example. After the merge account 8 has 60 + 41 credits, and at time 6 the two accounts had 0 and 41."),
    case("h-nothing-there", True, 5, [("mostActive", 1, 3), ("deposit", 2, 1, 1), ("accept", 3, 1, 1), ("offer", 4, 1, 2, 1), ("merge", 5, 1, 2), ("balanceAt", 6, 1, 0), ("open", 7, 1), ("offer", 8, 1, 1, 1), ("merge", 9, 1, 1), ("balanceAt", 10, 1, 3), ("mostActive", 11, 1)]),
    case("h-expiry-edge", True, 5, [("open", 1, 1), ("open", 2, 2), ("deposit", 3, 1, 9), ("offer", 10, 1, 2, 4), ("offer", 11, 1, 2, 5), ("accept", 14, 2, 1), ("accept", 16, 2, 2), ("balanceAt", 17, 1, 15), ("balanceAt", 18, 1, 16), ("balanceAt", 19, 2, 14), ("balanceAt", 20, 2, 13), ("accept", 21, 2, 1), ("mostActive", 22, 2)]),
    case("h-refund-dated", True, 10, [("open", 1, 1), ("open", 2, 2), ("deposit", 3, 1, 100), ("offer", 4, 1, 2, 10), ("offer", 5, 1, 2, 20), ("offer", 6, 1, 2, 30)] + [("balanceAt", 1000 + t, 1, t) for t in (3, 4, 5, 6, 13, 14, 15, 16, 999)]),
    case("h-merge-sender", True, 10, [("open", 1, 1), ("open", 2, 2), ("open", 3, 3), ("deposit", 4, 1, 50), ("offer", 5, 1, 2, 20), ("offer", 6, 1, 2, 30), ("merge", 7, 3, 1), ("accept", 8, 2, 1), ("mostActive", 9, 3), ("balanceAt", 30, 3, 15), ("balanceAt", 31, 3, 16), ("balanceAt", 32, 1, 5), ("open", 33, 1)]),
    case("h-merge-receiver", True, 10, [("open", 1, 1), ("open", 2, 2), ("open", 3, 3), ("deposit", 4, 1, 50), ("offer", 5, 1, 2, 20), ("offer", 6, 1, 2, 30), ("merge", 7, 3, 2), ("accept", 8, 2, 1), ("accept", 9, 3, 1), ("mostActive", 10, 3), ("accept", 16, 3, 2), ("deposit", 17, 1, 1)]),
    case("h-merge-both-sides", True, 10, [("open", 1, 1), ("open", 2, 2), ("open", 3, 3), ("deposit", 4, 1, 50), ("deposit", 5, 3, 89), ("offer", 6, 1, 2, 20), ("offer", 7, 1, 2, 30), ("merge", 8, 2, 1), ("balanceAt", 9, 2, 8), ("accept", 10, 2, 1), ("mostActive", 11, 2), ("balanceAt", 12, 2, 12), ("balanceAt", 20, 2, 17), ("mostActive", 21, 2)]),
    case("h-merge-chain", True, 3, [("open", i, i) for i in range(1, 7)] + [("deposit", 10 + i, i, 10**i) for i in range(1, 7)] + [("offer", 17, 6, 1, 500000), ("merge", 18, 2, 1), ("merge", 19, 3, 2), ("accept", 21, 3, 1), ("merge", 22, 5, 6), ("merge", 23, 3, 5), ("merge", 24, 6, 3), ("merge", 25, 4, 3)] + [("balanceAt", 30 + t, 4, t) for t in range(9, 26)]),
    case("h-big-numbers", True, B, [("open", 1, B), ("open", 2, 1)] + [("deposit", i, B, B) for i in range(3, 9)] + [("offer", 9, B, 1, B), ("offer", 10, B, 1, B), ("accept", B - 2, 1, 1), ("balanceAt", B - 1, B, 10), ("mostActive", B, B)]),
]
for i, (n, hold, ids, gap, most, mix) in enumerate([(60, 12, 4, 3, 20, MIX), (200, 20, 8, 4, 50, MIX), (500, 30, 40, 3, 100, [3, 5, 2, 6, 5, 1, 4]), (700, 400, 60, 5, 1000, [3, 4, 2, 7, 5, 1, 4])]):
    tests.append(case(f"h-rand-{i}", True, hold, rand(rng, n, hold, ids, gap, most, mix)))
tests.append(case("h-large", True, 300, rand(rng, 2000, 300, 400, 3, B, [8, 8, 1, 8, 5, 1, 5])))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
