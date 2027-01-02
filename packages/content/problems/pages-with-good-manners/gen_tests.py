"""Writes tests.json for pages-with-good-manners. The expected times come from trying every ms until the rules allow
the next request, the rows from a sort of all lines. solution.py is run through harness.py against them.
Run: python3 gen_tests.py"""
import json
import os
import random
import re

here = os.path.dirname(os.path.abspath(__file__))
judged = {}
for name in ("solution.py", "harness.py"):
    exec(open(os.path.join(here, name)).read(), judged)
rng = random.Random(9)


def expected(per_second, took, pages, trouble):
    sent, log, t, failed = [], [], 0, None
    for page in range(1, len(pages) + 1):
        answers = [x[1:] for x in trouble if x[0] == page] + [[200, 0]]
        for k, (status, after) in enumerate(answers):
            while sum(s > t - 1000 for s in sent[-20:]) >= per_second:
                t += 1
            sent.append(t)
            log.append(f"{page} at {t}")
            t += took
            if status == 200:
                break
            if k == 4 or (status != 429 and status < 500):
                failed = page
                break
            t += max([200, 400, 800, 1600][k], after)
        if failed:
            break
    log.append(f"end at {t}")
    if failed:
        return [[f"failed on page {failed}"], log]
    lines = sorted({tuple(d.split(" ")) for p in pages for d in p}, key=lambda d: (int(d[0]), int(d[1])))
    return [[",".join([d[0], d[1], *item.split(":")]) for d in lines for item in d[2:]], log]


def case(cid, per_second, took, pages, trouble=(), explanation=None):
    trouble = [list(t) for t in trouble]
    assert 1 <= len(pages) <= 200 and 1 <= per_second <= 20 and 1 <= took <= 2000
    content = {}
    for p in pages:
        assert len(p) <= 50 and len({d.split()[1] for d in p}) == len(p)
        for d in p:
            time, number, *items = d.split(" ")
            assert 0 <= int(time) <= 10**9 and 1 <= int(number) <= 10**9 and 1 <= len(items) <= 5
            assert all(re.fullmatch(r"[a-z]{1,12}:\d+", i) and 1 <= int(i.split(":")[1]) <= 10**6 for i in items)
            assert content.setdefault(number, d) == d
    for page, status, after in trouble:
        assert 1 <= page <= len(pages) and 400 <= status <= 599 and 0 <= after <= 10**4
    want = expected(per_second, took, pages, trouble)
    got = judged["NurseryCheck"]().fetchRows(per_second, took, pages, trouble)
    assert got == want, (cid, got, want)
    t = {"id": cid, "hidden": explanation is None, "ctorArgs": [],
         "calls": [{"method": "fetchRows", "args": [per_second, took, pages, trouble]}], "expected": [want]}
    if explanation:
        t["explanation"] = explanation
    return t


PLANTS = ["rose", "fern", "moss", "ivy", "tulip", "aster", "chrysanthemu", "box"]


def shop(n_pages, most, times=10**9, again=0.2):
    """Random pages; some deliveries of a page come again on the next one."""
    pages, used = [], set()
    for _ in range(n_pages):
        page = [d for d in pages[-1] if rng.random() < again] if pages else []
        for _ in range(rng.randint(0, most - len(page))):
            number = rng.randint(1, 10**9 if times > 1000 else 3000)
            if number not in used:
                used.add(number)
                items = [f"{rng.choice(PLANTS)}:{rng.choice([rng.randint(1, 20), rng.randint(1, 10**6)])}" for _ in range(rng.randint(1, 3))]
                page.append(f"{rng.randint(0, times)} {number} {' '.join(items)}")
        rng.shuffle(page)
        pages.append(page)
    return pages


def failures(n_pages, rate, most=4):
    out = []
    for page in range(1, n_pages + 1):
        k = 0
        while k < most and rng.random() < rate:
            out.append([page, rng.choice([429, 429, 500, 502, 503, 599]), rng.choice([0, 0, 0, 150, 300, 900, 1700, 2500])])
            k += 1
    rng.shuffle(out)
    return out


for _ in range(300):  # the small cases are only checked, not written
    n = rng.randint(1, 5)
    case("check", rng.randint(1, 3), rng.choice([1, 50, 400, 1200]), shop(n, 3, 5), failures(n, 0.5, 5))

small = shop(6, 4, 50)
tests = [
    case("s1-two-pages", 2, 50, [["30 7 fern:2 moss:10", "10 9 rose:1"], ["30 7 fern:2 moss:10", "30 4 ivy:3"]], [[1, 503, 0]],
         "The first try for page 1 fails at 50, so the next one is at 250. Page 2 has to wait until 1000 ms after the first request. Delivery 7 is on both pages but has its rows only once."),
    case("s2-retry-after", 5, 20, [["5 1 box:4"]], [[1, 429, 700], [1, 429, 100]],
         "After the first failure, at 20, the server asks for 700 ms, which is more than 200. After the second, at 740, it asks for 100 ms, which is less than 400. So the third request is at 1140."),
    case("s3-gives-up", 10, 10, [["1 1 ivy:1"], ["2 2 ivy:2"]], [[2, 500, 0]] * 5,
         "Page 2 fails five times, with waiting times of 200, 400, 800 and 1600 ms in between. After the fifth failure there is no further waiting."),
    case("empty-pages", 3, 10, [[], [], ["7 7 rose:7"], []]),
    case("one-empty-page", 1, 1, [[]]),
    case("forbidden", 4, 30, [["1 1 ivy:1"], ["2 2 ivy:2"]], [[2, 403, 5000]]),
    case("missing-after-retry", 4, 30, [["1 1 ivy:1"]], [[1, 503, 0], [1, 404, 0]]),
    case("fourth-retry-works", 4, 30, [["1 1 ivy:1"], ["2 2 ivy:2"]], [[1, 599, 0]] * 4 + [[2, 429, 0]] * 4),
    case("one-per-second", 1, 10, small, [[2, 503, 0], [3, 503, 1500], [5, 429, 990]]),
    case("exactly-the-limit", 4, 250, small),
    case("slow-server", 2, 1500, small, [[1, 500, 0]]),
    case("failures-count-for-the-limit", 3, 1, small, [[1, 503, 0], [1, 503, 0], [2, 503, 0]]),
    case("sorted-as-numbers", 5, 10, [["100 2 rose:1", "9 30 fern:1"], ["9 4 moss:1", "100 11 ivy:2 box:1 ivy:2"]]),
    case("whole-page-again", 20, 40, [["3 3 rose:1", "2 2 rose:1"], ["2 2 rose:1", "3 3 rose:1"], ["1 1 rose:1", "3 3 rose:1"]]),
    case("random-trouble", 3, 120, shop(30, 6), failures(30, 0.5)),
    case("many-pages", 10, 15, shop(200, 3), failures(200, 0.15)),
    case("large", 20, 5, shop(60, 50, 1000, 0.1), failures(60, 0.3)),
]
with open(os.path.join(here, "tests.json"), "w") as f:
    f.write("[\n" + ",\n".join(json.dumps(t, separators=(",", ":")) for t in tests) + "\n]\n")
print(len(tests), "tests")
