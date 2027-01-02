"""Writes tests.json for start-screen-with-gaps. The expected values follow each service on its own, try by try, with
all delays known. solution.py is run through harness.py against them. Run: python3 gen_tests.py"""
import json
import os
import random
import re

here = os.path.dirname(os.path.abspath(__file__))
judged = {}
for name in ("solution.py", "harness.py"):
    exec(open(os.path.join(here, name)).read(), judged)
rng = random.Random(4)
NEEDED = {"member": ("id", "name"), "card": ("last4",), "pool": ("title",)}


def follow(service, key, time, replies):
    """(status or 0, fields, time when settled, requests)"""
    mine = [r.split() for r in replies if r.split()[0] == service]
    requests = []
    for k in range(3):
        requests.append((time, service, key))
        delay, status = (int(mine[k][1]), int(mine[k][2])) if k < len(mine) else (10**6, 0)
        if delay < 200 and status < 500:
            return status, dict(f.split("=") for f in mine[k][3:]), time + delay, requests
        time += min(delay, 200)
    return 0, {}, time, requests


def expected(login, replies):
    status, member, time, log = follow("member", login, 0, replies)
    if status != 200:
        screen = ["error=" + ("unknown member" if status == 404 else "try again later")]
    else:
        screen = ["name=" + member["name"]]
        ends = []
        for service, field in (("card", "last4"), ("pool", "title")):
            s, fields, end, more = follow(service, member["id"], time, replies)
            screen.append(f"{service}=" + {200: fields.get(field), 404: "none", 0: "unavailable"}[s])
            ends.append(end)
            log += more
        time = max(ends)
    return sorted(screen) + [f"ready at {time}"] + [f"{s}({k}) at {t}" for t, s, k in sorted(log)]


def call(login, replies):
    for r in replies:
        service, delay, status, *fields = r.split(" ")
        assert 1 <= int(delay) <= 10**4 and int(delay) != 200 and all(re.fullmatch(r"\w+=[\w-]+", f) for f in fields)
        assert int(status) in (200, 404) or 500 <= int(status) <= 599
        assert int(status) != 200 or all(any(f.startswith(n + "=") for f in fields) for n in NEEDED[service])
    want = expected(login, replies)
    got = judged["ScreenCheck"]().startScreen(login, replies)
    assert got == want, (replies, got, want)
    return {"method": "startScreen", "args": [login, replies]}, want


def case(cid, cases, explanation=None):
    done = [call(*c) for c in cases]
    t = {"id": cid, "hidden": explanation is None, "ctorArgs": [], "calls": [c for c, _ in done], "expected": [w for _, w in done]}
    if explanation:
        t["explanation"] = explanation
    return t


def some(bad):
    member_id, replies = rng.randint(1, 999), []
    for service in NEEDED:
        for _ in range(rng.choice([1, 2, 3, 3, 4])):
            delay = rng.choice([rng.randint(1, 199), rng.randint(1, 199), rng.randint(201, 700)]) if rng.random() < bad else rng.randint(1, 150)
            status = rng.choice([500, 502, 503, 504, 404]) if rng.random() < bad else 200
            fields = {"member": f"id={member_id} name=M{rng.randint(1, 99)} risk={rng.randint(1, 9)}",
                      "card": f"last4={rng.randint(1000, 9999)} token=t{rng.randint(1, 99)}",
                      "pool": f"title=P{rng.randint(1, 99)} door={rng.randint(1000, 9999)}"}[service]
            replies.append(f"{service} {delay} {status}" + (" " + fields if status == 200 else ""))
    rng.shuffle(replies)
    return f"user{rng.randint(1, 99)}", replies


for _ in range(3000):  # only checked, not written
    call(*some(rng.choice([0.1, 0.5, 0.9])))

ADA = "member 40 200 id=17 name=Ada risk=3"
CARD, POOL = "card 20 200 last4=4410 token=x9", "pool 60 200 title=North door=7781"
tests = [
    case("s1-slow-and-broken", [("ada7", [ADA, "card 500 200 last4=1111", "card 30 503", CARD, "pool 60 404"])],
         "The member is known at 40. The first card request is given up at 240, the second fails at 270, and the third brings 4410 at 290. The pool service has no entry, so the screen says none."),
    case("s2-all-well", [("ben", ["member 25 200 id=8 name=Ben", "pool 90 200 title=South door=12", "card 70 200 last4=0032 token=q"])],
         "Both optional services are asked at 25. The slower one answers after 90 ms, so the screen is ready at 115. The internal fields door and token are left out."),
    case("s3-no-member", [("eve", ["member 15 404"]), ("eve", ["member 15 500", "member 15 502"])],
         "In the first call there is no such member, and nothing else is asked. In the second, two tries fail after 15 ms each and the third is never answered, so the lookup fails at 230."),
    case("card-never-answers", [("ada7", [ADA, POOL])]),
    case("both-never-answer", [("ada7", [ADA])]),
    case("nothing-answers", [("ada7", [])]),
    case("third-try-works", [("ada7", ["member 10 500", "member 300 200 id=1 name=Old", ADA, "card 1 503", "card 1 503", CARD, "pool 199 599", "pool 199 500", "pool 199 200 title=West"])]),
    case("fourth-would-work", [("ada7", [ADA, "card 5 500", "card 5 500", "card 5 500", CARD, "pool 201 200 title=A", "pool 201 200 title=B", "pool 201 200 title=C", POOL])]),
    case("edge-of-the-limit", [("ada7", ["member 199 200 id=5 name=Io", "card 199 200 last4=1999", "pool 201 200 title=Late", "pool 199 200 title=OnTime"])]),
    case("late-reply-during-next-try", [("ada7", [ADA, "card 250 200 last4=1111", "card 150 200 last4=2222", "pool 230 404", "pool 120 200 title=East"])]),
    case("late-member-reply-while-asking-others", [("ada7", ["member 230 200 id=99 name=Wrong", "member 10 200 id=3 name=Right", "card 90 200 last4=3333", "pool 20 200 title=Lake"])]),
    case("late-error-of-a-given-up-try", [("ada7", [ADA, "card 260 503", "card 180 200 last4=5555", "pool 220 500", "pool 110 200 title=Hill"])]),
    case("same-moment", [("ada7", [ADA, "card 80 500", "pool 80 500", "card 80 200 last4=8080", "pool 80 404"])]),
    case("not-found-in-time", [("ada7", [ADA, "card 30 404", "card 30 200 last4=1", "pool 210 404", "pool 50 200 title=Dam"])]),
    case("random-mild", [some(0.2) for _ in range(40)]),
    case("random-bad", [some(0.6) for _ in range(60)]),
    case("random-awful", [some(0.9) for _ in range(60)]),
]
with open(os.path.join(here, "tests.json"), "w") as f:
    f.write("[\n" + ",\n".join(json.dumps(t) for t in tests) + "\n]\n")
print(len(tests), "tests")
