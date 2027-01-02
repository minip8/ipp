"""Writes tests.json for nothing-runs-until-asked. The expected values come from a model that does not use the library:
it writes down what happens to every row, step by step, and cuts that record where the first limit is used up.
solution.py with the harness must agree."""
import json, pathlib, random

here = pathlib.Path(__file__).parent
ns = {}
exec(compile((here / "solution.py").read_text() + "\n" + (here / "harness.py").read_text(), "judged", "exec"), ns)


class Model:
    def __init__(self, rows, times):
        self.table, self.times, self.queries, self.used = rows, times, [[]], [0, 0, 0]

    def step(self, id, text):
        self.queries.append(self.queries[id] + [text.split()])
        return len(self.queries) - 1

    def run(self, steps):
        if ["limit", "0"] in steps: return []
        self.used[0] += 1
        reached = [0] * len(steps)
        out = []
        for i in range(len(self.table) * self.times):
            self.used[1] += 1
            assert i < 10**5
            row, last, kept = self.table[i % len(self.table)], False, True
            for s, (kind, *w) in enumerate(steps):
                if kind == "limit":
                    reached[s] += 1
                    last = last or reached[s] == int(w[0])
                    continue
                if kind != "own": self.used[2] += 1
                if kind == "select": row = [row[int(c)] for c in w]
                else:
                    v, x = row[int(w[0])], int(w[2])
                    if not {"<": v < x, ">": v > x, "=": v == x}[w[1]]:
                        kept = False
                        break
            if kept: out.append(row)
            if last: break
        return out

    def rows(self, id): return self.run(self.queries[id])

    def group(self, id, k, v):
        out = self.run(self.queries[id])
        return [[key] + [r[v] for r in out if r[k] == key] for key in sorted({r[k] for r in out})]

    def totals(self, id):
        out = self.run(self.queries[id] + [["own", "3", "=", "0"]])
        return [[c, sum(r[2] for r in out if r[1] == c)] for c in sorted({r[1] for r in out})]

    def cancelled(self, id, n):
        return [r[0] for r in self.run(self.queries[id] + [["own", "3", "=", "1"], ["limit", str(n)]])]

    def work(self):
        out, self.used = self.used, [0, 0, 0]
        return out


def case(id, rows, times, calls, explanation=None):
    assert 1 <= len(rows) <= 5000 and 1 <= times <= 10**9 and len(calls) <= 100
    assert len({len(r) for r in rows}) == 1 and 1 <= len(rows[0]) <= 6 and all(abs(x) <= 10**9 for r in rows for x in r)
    model, mine = Model(rows, times), ns["QueryCheck"]([list(r) for r in rows], times)
    expected = []
    for m, *a in calls:
        e = getattr(model, m)(*a)
        assert getattr(mine, m)(*a) == e, (id, m, a)
        assert max(map(len, model.queries)) <= 20
        expected.append(e)
    t = {"id": id, "hidden": explanation is None, "ctorArgs": [rows, times], "calls": [{"method": m, "args": a} for m, *a in calls], "expected": expected}
    if explanation: t["explanation"] = explanation
    return t


def orders(rng, n, customers, high=1000, cancel=0.3):
    return [[i + 1, rng.randint(1, customers), rng.randint(1, high), int(rng.random() < cancel)] for i in range(n)]


def chains(rng, count, length):
    """Random queries that branch from earlier ones, each run in some way."""
    calls, width = [], {0: 4}
    for id in range(1, count + 1):
        src = rng.choice(list(width)) if rng.random() < 0.5 else id - 1
        kind = rng.choice(["where", "where", "limit", "limit", "select"])
        if kind == "where": text = f"where {rng.randrange(width[src])} {rng.choice('<>')} {rng.randint(1, length)}"; w = width[src]
        elif kind == "limit": text = f"limit {rng.choice([1, 2, 3, 5, 10, 50])}"; w = width[src]
        else: w = rng.randint(1, 5); text = "select " + " ".join(str(rng.randrange(width[src])) for _ in range(w))
        width[id] = w
        calls += [("step", src, text), rng.choice([("rows", id), ("group", id, rng.randrange(w), rng.randrange(w))]), ("work",)]
    return calls


rng = random.Random(62)
A = [[1, 7, 30, 0], [2, 8, 90, 1], [3, 7, 60, 0], [4, 8, 10, 0]]
many = orders(rng, 5000, 300, 10**9)
tests = [
    case("s1", A, 1, [("step", 0, "where 2 > 20"), ("step", 1, "limit 2"), ("work",), ("rows", 2), ("work",), ("group", 1, 1, 0), ("totals", 0), ("cancelled", 0, 1)],
         "Adding steps does no work. Query 2 is complete after the rows of orders 1 and 2, so two rows were read and the test was called twice. Orders 1, 2 and 3 have an amount above 20. Order 2 is cancelled, so it is missing in the totals."),
    case("s2", A, 10**9, [("step", 0, "limit 3"), ("step", 1, "where 1 = 8"), ("rows", 2), ("step", 0, "where 1 = 8"), ("step", 3, "limit 3"), ("rows", 4), ("work",)],
         "Query 2 looks at three rows and keeps those of customer 8. Query 4 takes the first three rows of customer 8; the table repeats its four rows, so it finds them in rows 2, 4 and 6. That makes 3 + 6 rows read in two passes, and 3 + 6 calls."),
    case("s3", A, 1, [("step", 0, "select 1 2"), ("step", 1, "limit 1"), ("rows", 2), ("rows", 2), ("rows", 1), ("group", 1, 0, 1)],
         "Running a query does not use it up: query 2 gives the same row twice, and query 1 still has no limit. After the select, column 0 is the customer and column 1 the amount."),
    case("h-zero", A, 10**9, [("step", 0, "limit 0"), ("rows", 1), ("group", 1, 0, 0), ("step", 0, "where 0 > 0"), ("step", 2, "limit 4"), ("step", 3, "limit 0"), ("rows", 4), ("cancelled", 0, 0), ("totals", 1), ("work",)]),
    case("h-two-limits", A, 1000, [("step", 0, "limit 7"), ("step", 1, "where 1 = 7"), ("step", 2, "limit 2"), ("rows", 3), ("work",), ("step", 2, "limit 4"), ("rows", 4), ("work",), ("step", 2, "limit 9"), ("rows", 5), ("work",)]),
    case("h-last-row-dropped", A, 1000, [("step", 0, "limit 2"), ("step", 1, "where 1 = 7"), ("step", 2, "select 0"), ("rows", 3), ("work",)]),
    case("h-short-table", A, 1, [("step", 0, "limit 4"), ("step", 0, "limit 5"), ("step", 0, "limit 1000000000"), ("rows", 1), ("work",), ("rows", 2), ("rows", 3), ("work",), ("cancelled", 0, 9), ("work",)]),
    case("h-branches", A, 3, [("step", 0, "where 2 > 20"), ("step", 1, "limit 2"), ("step", 1, "limit 5"), ("step", 1, "select 0 3"), ("rows", 1), ("rows", 2), ("rows", 3), ("rows", 4), ("rows", 2), ("work",)]),
    case("h-steps-before", A, 50, [("step", 0, "limit 6"), ("totals", 1), ("cancelled", 1, 5), ("step", 0, "select 0 1 2 3"), ("step", 2, "where 2 < 95"), ("cancelled", 3, 3), ("work",), ("totals", 3), ("work",)]),
    case("h-no-orders", [[5, 5, 5, 1], [6, 5, 5, 1]], 2, [("totals", 0), ("cancelled", 0, 3), ("step", 0, "where 0 < 0"), ("totals", 1), ("group", 1, 0, 0), ("rows", 1), ("work",)]),
    case("h-negative", [[-3], [0], [-3], [7]], 2, [("group", 0, 0, 0), ("step", 0, "where 0 < 0"), ("step", 1, "limit 3"), ("rows", 2), ("work",)]),
    case("h-rand-0", orders(rng, 60, 5, 60), 1, chains(rng, 30, 60)),
    case("h-rand-1", orders(rng, 200, 200, 200), 2, chains(rng, 30, 200)),
    case("h-endless", many[:50], 10**9, [("step", 0, "where 1 > 150"), ("step", 1, "limit 1000"), ("group", 2, 1, 0), ("cancelled", 1, 500), ("work",)]),
    case("h-large", many, 20, [("totals", 0), ("work",), ("step", 0, "where 1 < 3"), ("group", 1, 1, 0), ("work",)]),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
