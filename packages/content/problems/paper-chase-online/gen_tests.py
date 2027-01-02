"""Writes tests.json for paper-chase-online. The expected values come from the finished graph: what each page gives
in the end and what it costs is known, and distances are relaxed until nothing changes. solution.py is run through
harness.py against them. Run: python3 gen_tests.py"""
import json
import os
import random
import re

here = os.path.dirname(os.path.abspath(__file__))
judged = {}
for name in ("solution.py", "harness.py"):
    exec(open(os.path.join(here, name)).read(), judged)
rng = random.Random(21)
ADDRESS = r"/[a-z0-9/]{0,30}"


def outcome(replies):
    """(word or None, links, number of requests) of a page."""
    for k in range(1, 5):
        r = replies[min(k, len(replies)) - 1]
        if r.startswith("404"):
            return None, [], k
        if m := re.fullmatch(r"200 word:([a-z]{1,20});", r):
            return m[1], [], k
        if m := re.fullmatch(rf"200 next:((?:{ADDRESS}(?:,{ADDRESS})*)?);", r):
            return None, m[1].split(",") if m[1] else [], k
    return None, [], 4


def expected(start, pages, hall):
    site = {p[0]: outcome(p[1:]) for p in pages}
    for i in range(1, hall + 1):
        site[f"/hall/{i}"] = None, [f"/hall/{i + 1}" if i < hall else "/garden"], 1
    missing = None, [], 1
    far = {start: 0}
    todo = [start]  # any order of work gives the same distances
    while todo:
        a = todo.pop()
        for b in site.get(a, missing)[1]:
            if far.get(b, 10**9) > far[a] + 1:
                far[b] = far[a] + 1
                todo.append(b)
    words = [(far[a], site[a][0]) for a in far if site.get(a, missing)[0]]
    d, word = min(words, default=(10**9, ""))
    return [word, f"{sum(site.get(a, missing)[2] for a in far if far[a] <= d)} requests"]


def case(cid, start, pages, hall=0, explanation=None):
    assert len(pages) <= 2000 and 0 <= hall <= 10**5 and len({p[0] for p in pages}) == len(pages)
    assert all(re.fullmatch(ADDRESS, p[0]) and len(p) > 1 and not p[0].startswith("/hall/") for p in pages)
    assert all(re.fullmatch(r"(200 .*)|404|429|5\d\d", r) for p in pages for r in p[1:])
    assert sum(r.count("/") for p in pages for r in p[1:]) <= 10**4
    want = expected(start, pages, hall)
    got = judged["ChaseCheck"]().findWord(start, pages, hall)
    assert got == want, (cid, got, want)
    t = {"id": cid, "hidden": explanation is None, "ctorArgs": [],
         "calls": [{"method": "findWord", "args": [start, pages, hall]}], "expected": [want]}
    if explanation:
        t["explanation"] = explanation
    return t


def damaged(body):
    return rng.choice([body[:-1], body[:rng.randrange(len(body))], body[1:], "<html>busy</html>", "oops;"])


def site(n, links, words, trouble, missing=0.05):
    """n random pages /p0../p<n-1>; about `trouble` of all requests fail."""
    pages = []
    for i in range(n):
        if rng.random() < words:
            body = "word:" + "".join(rng.choice("abcdef") for _ in range(rng.randint(1, 4))) + ";"
        else:
            to = [f"/p{n + 7}" if rng.random() < missing else f"/p{rng.randrange(n)}" for _ in range(rng.randint(0, links))]
            body = "next:" + ",".join(to) + ";"
        bad = []
        while len(bad) < 5 and rng.random() < trouble:
            bad.append(rng.choice(["503", "500", "429", "200 " + damaged(body), "200 " + damaged(body)]))
        pages.append([f"/p{i}", *bad, "200 " + body])
    return pages


def ring(n, body_of_last):
    return [[f"/r{i}", f"200 next:/r{i + 1},/r{(i * 7) % n};"] for i in range(n - 1)] + [[f"/r{n - 1}", "200 " + body_of_last]]


for _ in range(500):  # the small cases are only checked, not written
    case("check", "/p0", site(rng.randint(1, 8), 3, rng.choice([0.1, 0.3]), rng.choice([0, 0.3, 0.7])))

barn = [["/gate", "503", "200 next:/well,/barn;"], ["/well", "200 next:/gate,/attic;"],
        ["/barn", "200 next:/at", "200 next:/attic,/shed;"], ["/shed", "200 word:plum;"]]
tests = [
    case("s1-old-website", "/gate", barn, 0,
         "/gate and /barn need two requests each, because their first reply is bad. /well, /shed and the missing /attic need one each. The word is 2 steps away."),
    case("s2-two-words", "/a", [["/a", "200 next:/b,/c;"], ["/b", "200 word:moss;"], ["/c", "200 word:fern;"]], 0,
         "Both words are one step away, and fern comes before moss. All three pages are requested."),
    case("s3-never-recovers", "/a", [["/a", "200 next:/b,/a;"], ["/b", "503"]], 0,
         "/b fails four times and counts as a dead end, so no word can be reached: 1 + 4 requests."),
    case("word-at-start", "/", [["/", "500", "429", "503", "200 word:a;"]]),
    case("start-missing", "/nowhere", [["/a", "200 word:x;"]]),
    case("missing-after-trouble", "/a", [["/a", "503", "404", "200 word:x;"]]),
    case("fifth-would-work", "/a", [["/a", "200 next:/b,/c;"], ["/b", "503", "200 word:no", "500", "200 ;", "200 word:no;"], ["/c", "200 next:/d;"], ["/d", "200 word:yes;"]]),
    case("damaged-looks-fine", "/a", [["/a", "200 next:/b,/bad", "200 next:/b,/badge,/b;"], ["/b", "200 next:;"],
                                      ["/bad", "200 word:trap;"], ["/badge", "200 word:tra", "200 word:trail;"]]),
    case("farther-word-listed-first", "/a", [["/a", "200 next:/long,/short;"], ["/long", "200 next:/l;"], ["/l", "200 next:/w;"], ["/w", "200 word:apple;"],
                                             ["/short", "200 next:/s;"], ["/s", "200 word:zebra;"]]),
    case("same-links-often", "/a", [["/a", "200 next:/b,/b,/c,/b,/a;"], ["/b", "200 next:/d,/c,/d;"], ["/c", "200 next:/d,/a,/b;"], ["/d", "503", "200 next:/e;"], ["/e", "200 word:end;"]]),
    case("ring", "/r0", ring(300, "word:home;")),
    case("no-word", "/p0", site(200, 4, 0, 0.3)),
    case("random-trouble", "/p0", site(400, 2, 0.03, 0.5)),
    case("random-wide", "/p0", site(900, 6, 0.002, 0.3)),
    case("long-hall", "/hall/1", [["/garden", "503", "200 word:rose;"]], 10**5),
    case("hall-and-site", "/p0", site(300, 3, 0, 0.2) + [["/garden", "200 next:/p0,/hall/5,/bench;"], ["/bench", "200 word:oak;"]], 3000),
]
last = tests[-1]["calls"][0]["args"][1]
last[0][-1] = "200 next:/p1,/p2,/hall/1,/p3;"
tests[-1] = case("hall-and-site", "/p0", last, 3000)
with open(os.path.join(here, "tests.json"), "w") as f:
    f.write("[\n" + ",\n".join(json.dumps(t, separators=(",", ":")) for t in tests) + "\n]\n")
print(len(tests), "tests")
