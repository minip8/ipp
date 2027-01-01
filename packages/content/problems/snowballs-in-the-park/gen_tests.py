"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against the rules applied team by team."""
import json, random, re, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

ORDER = re.compile(r"([a-z]{1,8}) ([a-z]{1,8}) (?:hold|(?:move|help) ([a-z]{1,8}))")


def brute(orders):
    rows = [o.split(" ") for o in orders]
    end = lambda r: r[3] if r[2] == "move" else r[1]
    attacked = lambda r: any(o[2] == "move" and o[3] == r[1] for o in rows if o is not r)
    strength = lambda r: 1 + sum(h[2] == "help" and h[3] == r[0] and not attacked(h) for h in rows)
    out = []
    for r in rows:
        beaten = any(end(o) == end(r) and strength(o) >= strength(r) for o in rows if o is not r)
        out.append((r[0], "out" if beaten else end(r)))
    return [" ".join(p) for p in sorted(out)]


def case(id, hidden, orders, explanation=None):
    rows = [o.split(" ") for o in orders]
    teams = {r[0] for r in rows}
    assert 1 <= len(orders) <= 10**4
    assert len(teams) == len({r[1] for r in rows}) == len(rows)
    for o, r in zip(orders, rows):
        assert ORDER.fullmatch(o) and r[1] != "out", o
        if r[2] == "move": assert r[3] not in (r[1], "out")
        if r[2] == "help": assert r[3] != r[0] and r[3] in teams
    got = mod.Solution().afterTheWhistle(list(orders))
    if len(orders) <= 60: assert got == brute(orders), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "afterTheWhistle", "args": [orders]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def names(rng, n, longest):
    seen = {}
    for _ in range(50 * n):
        if len(seen) == n: break
        w = "".join(rng.choice("abcdefghijklmnopqrstuvwxyz") for _ in range(rng.randint(1, longest)))
        if w != "out": seen[w] = True
    assert len(seen) == n
    return list(seen)


def rand(rng, n, moves, helps, spare, crowd, longest=3):
    """`moves` and `helps` are shares of the teams; they go to or help one of `crowd` targets."""
    teams, places = names(rng, n, longest), names(rng, n + spare, longest)
    goals, friends = rng.sample(places, min(crowd, len(places))), rng.sample(teams, min(crowd, n))
    orders = []
    for team, place in zip(teams, places):
        x = rng.random()
        goal, friend = rng.choice(goals), rng.choice(friends)
        if x < moves and goal != place: orders.append(f"{team} {place} move {goal}")
        elif moves <= x < moves + helps and friend != team: orders.append(f"{team} {place} help {friend}")
        else: orders.append(f"{team} {place} hold")
    return orders


rng = random.Random(146)
for _ in range(1500):
    n = rng.randint(1, 9)
    case("check", True, rand(rng, n, rng.random() * 0.7, 0.3, rng.randint(0, 3), rng.randint(1, 5), 2))

tests = [
    case("s1", False, ["owls mill hold", "hares ford move mill", "foxes pond help owls"],
         "The owls have strength 2 with the help of the foxes, the hares have 1. Nobody else is at the pond."),
    case("s2", False, ["owls mill hold", "hares ford move mill", "foxes pond help owls", "moles gate move pond"],
         "The moles attack the foxes, so the foxes give no help. Both places now have two teams of strength 1, and all four are out."),
    case("s3", False, ["bears hill move lake", "crows lake move hill", "ducks barn move oak", "elks yard move oak", "ants dam help elks"],
         "The bears and crows swap places without meeting. At the oak the elks have strength 2 and the ducks have 1."),
    case("h-one", True, ["a a hold"]),
    case("h-words", True, ["move hold help help", "help move move hold", "hold help move move"]),
    case("h-attacked-by-friend", True, ["kites cove move bay", "gulls bay help kites", "terns reef help gulls"]),
    case("h-help-in-a-circle", True, ["a p help b", "b q help c", "c r help a", "d s move p", "e t move q"]),
    case("h-attacked-gets-help", True, ["a p help b", "b q hold", "c r help a", "d s move p", "e t move q"]),
    case("h-one-above-a-tie", True, ["a p move z", "b q move z", "c r move z", "d s help a", "e t help a", "f u help b", "g v help c", "h w move p"]),
    case("h-tie-above-the-rest", True, ["a p move z", "b q move z", "c r move z", "d s help a", "e t help b", "f z hold"]),
    case("h-chain-of-moves", True, ["d p move q", "c q move r", "b r move s", "a s hold"]),
]
for i, (n, m, h, spare, crowd) in enumerate([(12, 0.5, 0.4, 3, 4), (40, 0.4, 0.5, 10, 12), (60, 0.3, 0.6, 5, 40)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, n, m, h, spare, crowd)))
tests.append(case("h-crowd", True, rand(rng, 1000, 0.45, 0.5, 20, 6)))
tests.append(case("h-large", True, rand(rng, 4500, 0.4, 0.5, 300, 2500, 4)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
