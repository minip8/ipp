"""Writes tests.json for amend-without-cancelling. Every expected value comes from Model, which keeps each price level as a
queue and computes all else from it; solution.py with harness.py must agree. Run: python3 gen_tests.py"""
import json
import pathlib
import random

here = pathlib.Path(__file__).parent
rng = random.Random(248)
space = {}
exec((here / "solution.py").read_text() + "\n" + (here / "harness.py").read_text(), space)


class Model:
    def __init__(self, names):
        self.names = names
        self.queues = {}  # (symbol, side, price) -> [[client, id, quantity], ...] in order of service
        self.views = [{} for _ in names]
        self.ids = [1] * len(names)
        self.log = []

    def where(self, name, oid):
        for key, q in self.queues.items():
            for o in q:
                if o[:2] == [name, oid]:
                    return key, q, o
        return None

    def say(self, text, reply):
        self.log.append(text + " -> " + reply)
        return reply == "OK"

    @staticmethod
    def bad(price, quantity):
        return "NO|bad price" if price < 1 else "NO|bad quantity" if quantity < 1 else None

    def add(self, c, symbol, side, price, quantity):
        oid, name = self.ids[c], self.names[c]
        reply = self.bad(price, quantity) or "OK"
        if not self.say(f"A|{name}|{oid}|{symbol}|{side}|{price}|{quantity}", reply):
            return 0
        self.queues.setdefault((symbol, side, price), []).append([name, oid, quantity])
        self.views[c][oid] = f"{oid}: {side} {quantity} {symbol} at {price}"
        self.ids[c] += 1
        return oid

    def cancel(self, c, oid):
        hit = self.where(self.names[c], oid)
        if hit:
            hit[1].remove(hit[2])
        self.views[c].pop(oid, None)
        return self.say(f"C|{self.names[c]}|{oid}", "OK" if hit else "NO|unknown order")

    def modify(self, c, oid, price, quantity):
        hit = self.where(self.names[c], oid)
        reply = "NO|unknown order" if not hit else self.bad(price, quantity) or "OK"
        if not hit:
            self.views[c].pop(oid, None)
        if reply == "OK":
            (symbol, side, old), queue, order = hit
            if price == old and quantity <= order[2]:
                order[2] = quantity
            else:
                queue.remove(order)
                self.queues.setdefault((symbol, side, price), []).append([order[0], oid, quantity])
            self.views[c][oid] = f"{oid}: {side} {quantity} {symbol} at {price}"
        return self.say(f"M|{self.names[c]}|{oid}|{price}|{quantity}", reply)

    def raw(self, text):  # only texts that the server refuses
        f = text.split("|")
        number = [x.lstrip("-").isdigit() for x in f]
        if f[0] == "M" and len(f) == 5 and all(number[2:]):
            hit = self.where(f[1], int(f[2]))
            reply = "NO|unknown order" if not hit else self.bad(int(f[3]), int(f[4]))
            assert reply, text
            return reply
        assert f[0] not in "AC" or len(f) not in (3, 7), text
        return "NO|bad message"

    def halt(self, symbol):
        self.queues = {k: q for k, q in self.queues.items() if k[0] != symbol}

    def traffic(self):
        out, self.log = self.log, []
        return out

    def book(self, symbol, side):
        keys = sorted((k for k in self.queues if k[:2] == (symbol, side)), key=lambda k: k[2], reverse=side == "buy")
        return [f"{n} {i}: {q} at {k[2]}" for k in keys for n, i, q in self.queues[k]]

    def volume(self, symbol, side, price):
        return sum(o[2] for o in self.queues.get((symbol, side, price), []))

    def open(self, c):
        return [self.views[c][i] for i in sorted(self.views[c])]


def case(cid, names, calls, explanation=None):
    assert 1 <= len(names) <= 10 and len(calls) <= 1000 and all(n.isalpha() for n in names)
    model, real = Model(names), space["DeskCheck"](names)
    expected = []
    for name, *args in calls:
        if name in ("add", "modify"):
            assert all(abs(v) <= 10**6 for v in args[-2:])
        want, got = getattr(model, name)(*args), getattr(real, name)(*args)
        assert want == got, (cid, name, args, want, got)
        expected.append(want)
    t = {"id": cid, "hidden": explanation is None, "ctorArgs": [names],
         "calls": [{"method": n, "args": a} for n, *a in calls], "expected": expected}
    if explanation:
        t["explanation"] = explanation
    return t


NAMES = ["ann", "bo", "cy", "dee", "ed", "flo", "gus", "hal", "ivy", "jo"]


def rand_case(cid, clients, n, prices, symbols=("OAK", "ELM")):
    calls, count = [], [0] * clients
    for _ in range(n):
        c, s, side = rng.randrange(clients), rng.choice(symbols), rng.choice(["buy", "sell"])
        what = rng.choices(["add", "modify", "cancel", "book", "volume", "open", "traffic", "halt"],
                           [30, 40, 6, 6, 8, 5, 2, 0.4])[0]
        price = 0 if rng.random() < 0.04 else rng.randint(100, 99 + prices)
        quantity = rng.choice([0, -3]) if rng.random() < 0.04 else rng.randint(1, 9)
        if what == "add":
            calls.append((what, c, s, side, price, quantity))
            count[c] += price > 0 and quantity > 0
        elif what == "modify":
            calls.append((what, c, rng.randint(1, count[c] + 1), price, quantity))
        elif what == "cancel":
            calls.append((what, c, rng.randint(1, count[c] + 1)))
        else:
            calls.append((what, *{"book": (s, side), "volume": (s, side, max(price, 1)), "open": (c,), "traffic": (),
                                  "halt": (s,)}[what]))
    calls += [("book", s, side) for s in symbols for side in ("buy", "sell")] + [("open", c) for c in range(clients)]
    return case(cid, NAMES[:clients], calls)


for _ in range(1500):
    rand_case("x", rng.randint(1, 3), 40, rng.randint(1, 3))

OAK = ("OAK", "buy")
tests = [
    case("s1-new-price", ["ann", "bo"],
         [("add", 0, *OAK, 100, 5), ("add", 1, *OAK, 101, 7), ("modify", 0, 1, 102, 4), ("traffic",), ("book", *OAK),
          ("volume", *OAK, 100), ("volume", *OAK, 102), ("open", 0)],
         "Ann's order moves from 5 at 100 to 4 at 102 and is now the best buy order. Nothing is left at 100."),
    case("s2-place-in-the-queue", ["ann", "bo", "cy"],
         [("add", 0, *OAK, 100, 5), ("add", 1, *OAK, 100, 5), ("add", 2, *OAK, 100, 5), ("modify", 0, 1, 100, 3),
          ("book", *OAK), ("modify", 1, 1, 100, 6), ("book", *OAK)],
         "Ann's order gets smaller and stays first. Bo's gets larger and goes behind Cy's."),
    case("s3-refused", ["ann", "bo"],
         [("add", 0, *OAK, 100, 5), ("modify", 0, 1, 0, 9), ("modify", 0, 1, 100, -1), ("modify", 1, 1, 100, 9),
          ("open", 0), ("cancel", 0, 1), ("modify", 0, 1, 100, 9), ("traffic",), ("book", *OAK), ("open", 0)],
         "The server refuses a price of 0 and a quantity of -1. Bo has no order 1, because the one on the server is Ann's. After the cancel, Ann has none either."),
    case("same-values", ["ann", "bo"],
         [("add", 0, *OAK, 100, 5), ("add", 1, *OAK, 100, 5), ("modify", 0, 1, 100, 5), ("book", *OAK),
          ("modify", 0, 1, 101, 5), ("modify", 0, 1, 100, 5), ("book", *OAK), ("volume", *OAK, 101),
          ("volume", *OAK, 100)]),
    case("lower-price-smaller", ["ann", "bo"],
         [("add", 0, "ELM", "sell", 50, 9), ("add", 1, "ELM", "sell", 49, 2), ("modify", 0, 1, 49, 1),
          ("book", "ELM", "sell"), ("volume", "ELM", "sell", 49), ("volume", "ELM", "sell", 50), ("traffic",)]),
    case("after-a-halt", ["ann", "bo"],
         [("add", 0, *OAK, 100, 5), ("add", 0, "ELM", "buy", 30, 2), ("add", 1, *OAK, 99, 1), ("halt", "OAK"),
          ("open", 0), ("modify", 0, 1, 0, 0), ("open", 0), ("modify", 0, 2, 31, 2), ("open", 0), ("open", 1),
          ("book", *OAK), ("volume", *OAK, 100), ("traffic",), ("add", 0, *OAK, 5, 5), ("modify", 0, 3, 6, 6),
          ("book", *OAK)]),
    case("raw-messages", ["ann"],
         [("add", 0, *OAK, 100, 5)] + [("raw", s) for s in
          ("M|ann|1|100", "M|ann|1|100|4|7", "M|ann|x|100|4", "M|ann|1||4", "M|ann|1|100|4x", "M", "M|ann|1|0|0",
           "M|ann|1|100|0", "M|ann|1|-5|4", "M|bo|1|100|4", "M|ann|2|0|4", "X|ann|1|100|4")]
         + [("book", *OAK), ("volume", *OAK, 100), ("open", 0)]),
    case("unknown-is-sent", ["ann"],
         [("modify", 0, 1, 10, 10), ("modify", 0, -4, 0, 10), ("traffic",), ("open", 0), ("add", 0, *OAK, 10, 1),
          ("modify", 0, 1, 10**6, 10**6), ("open", 0), ("traffic",)]),
    rand_case("random-one-price", 3, 120, 1, ("OAK",)),
    rand_case("random-few-prices", 4, 250, 3),
    rand_case("random-one-client", 1, 200, 4),
    rand_case("random-many", 10, 400, 6),
    rand_case("large", 10, 950, 20, ("OAK", "ELM", "ASH")),
]
(here / "tests.json").write_text("[\n" + ",\n".join(json.dumps(t, separators=(",", ":")) for t in tests) + "\n]\n")
print(len(tests), "tests")
