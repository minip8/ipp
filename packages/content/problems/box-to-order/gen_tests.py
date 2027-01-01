"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a version that gives every open order one rank over all rules and takes the best."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(boxes, orders, slack):
    closed, out = set(), []
    for label, count, note in boxes:
        ranks = []
        for i, (code, day, ordered) in enumerate(orders):
            if i in closed: continue
            d, padded = int(count) - int(ordered), f" {note} "
            if f" {code} " in padded: ranks.append((1, padded.index(f" {code} "), 0, i, "note", d))
            elif d == 0: ranks.append((2, int(day), 0, i, "exact", d))
            elif -slack <= d <= slack: ranks.append((3, int(day), abs(d), i, "close", d))
        if not ranks: out.append(label + " none"); continue
        best = sorted(ranks)[0]
        closed.add(best[3]); out.append(" ".join([label, orders[best[3]][0], best[4], str(best[5])]))
    return out


def case(id, hidden, boxes, orders, slack, explanation=None):
    got = mod.Solution().matchBoxes([list(b) for b in boxes], [list(o) for o in orders], slack)
    assert got == brute(boxes, orders, slack), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "matchBoxes", "args": [boxes, orders, slack]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, m, days, counts, slack, named):
    codes = rng.sample([f"{a}{i}" for a in "ABab" for i in range(1, max(4, m))], m)
    orders = [[c, str(rng.randint(0, days)), str(rng.randint(1, counts))] for c in codes]
    boxes = []
    for i in range(n):
        words = [rng.choice(["for", "order", "A", "1", "rest of", "sorry"]) for _ in range(rng.randint(0, 2))]
        if codes and rng.random() < named: words += rng.choices(codes, k=rng.randint(1, 3))
        if rng.random() < 0.15: words.append(rng.choice("ABab") + str(rng.randint(1, 999)))
        rng.shuffle(words)
        boxes.append([f"b{i}", str(rng.randint(1, counts)), " ".join(words)])
    return boxes, orders, slack


rng = random.Random(23)
for _ in range(4000):  # small cases, checked but not kept
    case("small", True, *rand(rng, rng.randint(1, 5), rng.randint(0, 5), 3, 8, rng.randint(0, 4), 0.3))

tests = [
    case("s1", False, [["red", "200", "second try"], ["blue", "480", "for Q7 as agreed"], ["green", "200", "Q7"], ["grey", "200", ""]],
         [["Q7", "12", "500"], ["Q8", "9", "205"], ["Q9", "15", "200"]], 10,
         "red has the exact count of Q9, blue names Q7, green names a closed order and is 5 short of Q8, and nothing is left for grey."),
    case("s2", False, [["n1", "70", "parts for K12 or K1"], ["n2", "70", "k12 K123"], ["n3", "70", "K1"]],
         [["K1", "30", "70"], ["K12", "40", "900"], ["K3", "9", "70"], ["K4", "9", "70"]], 0,
         "n1 names two open orders and K12 comes first in its note. No word of n2 is a code, and of the three orders for 70 screws K3 and K4 are due first, K3 being listed first. n3 names K1."),
    case("s3", False, [["x", "100", ""], ["y", "100", ""], ["z", "100", ""]],
         [["M1", "8", "99"], ["M2", "5", "106"], ["M3", "5", "96"], ["M4", "5", "104"], ["M5", "4", "107"]], 6,
         "M5 is 7 away, too far. M2, M3 and M4 are due on day 5: M3 and M4 differ by 4 and M3 is listed first, so x gets M3, y gets M4 and z gets M2."),
    case("h-no-orders", True, [["a", "5", "A1"], ["b", "5", ""]], [], 10**9),
    case("h-substring-codes", True, [["a", "1", "Q70"], ["b", "1", "xQ7 Q7x q7"], ["c", "1", "Q 7"], ["d", "1", "see Q7"]], [["Q7", "1", "50"]], 5),
    case("h-number-codes", True, [["a", "30", "30"], ["b", "7", "box 1 of 2"], ["c", "9", "12"]], [["12", "3", "30"], ["30", "4", "12"], ["2", "5", "9"]], 2),
    case("h-exact-beats-early", True, [["a", "50", "none"], ["b", "50", ""]], [["A1", "1", "51"], ["A2", "99", "50"], ["A3", "0", "49"]], 1),
    case("h-days-as-numbers", True, [["a", "9", ""], ["b", "9", ""], ["c", "10", ""]], [["A1", "100", "9"], ["A2", "20", "9"], ["A3", "9", "100"], ["A4", "9", "9"]], 90),
    case("h-slack-edge", True, [["a", "20", ""], ["b", "20", ""], ["c", "20", ""]], [["A1", "1", "31"], ["A2", "2", "30"], ["A3", "3", "10"], ["A4", "0", "9"]], 10),
    case("h-closed-then-falls-through", True, [["a", "1", "Z1"], ["b", "8", "Z1 Z2"], ["c", "8", "Z1 Z2"], ["d", "8", "Z2 Z1"]], [["Z1", "1", "8"], ["Z2", "1", "8"], ["Z3", "1", "8"], ["Z4", "1", "9"]], 1),
    case("h-big", True, [["a", str(10**9), ""], ["b", "1", ""], ["c", "1", ""]], [["A1", str(10**9), "1"], ["A2", str(10**9), str(10**9)], ["A3", "0", str(10**9)]], 10**9),
]
for i, a in enumerate([(12, 12, 5, 15, 2, .3), (40, 40, 10, 30, 1, .2), (60, 50, 4, 60, 3, .1), (100, 100, 30, 1000, 20, .2), (200, 200, 20, 300, 5, .15), (200, 200, 10**9, 10**9, 10**7, .1)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
