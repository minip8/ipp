"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a full table of which feature leads to which."""
import json, random, importlib.util, pathlib
from fractions import Fraction

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(rollouts, needs, calls):
    num = lambda v: sum(Fraction(int(p), 10**(7 * i)) for i, p in enumerate(v.split(".")))
    rules = {r.split(";")[0]: r.split(";")[1:] for r in rollouts}
    lines = [l.replace(" ", "").split(":") for l in needs.split("\n") if l.strip() and not l.strip().startswith("#")]
    edges = {(f, n) for f, names in lines for n in names.split(",") if n}
    out = []
    for feature, country, platform, version, active in calls:
        countries, versions = rules[feature]
        low = [v.split(":")[1] for v in versions.split(",") if v.split(":")[0] == platform]
        bad = (["country"] if countries != "*" and country not in countries.split(",") else []) + \
              (["version"] if not low or num(version) < num(low[0]) else [])
        if bad: out.append("off: " + ", ".join(bad)); continue
        names = sorted({x for e in edges for x in e} | {feature})
        to = {(a, b) for a, b in edges if a in rules and a not in active and b not in active}
        for k in names:
            to |= {(a, b) for a in names if (a, k) in to for b in names if (k, b) in to}
        ring = [x for x in names if (feature, x) in to and (x, feature) in to]
        gone = [x for x in names if (feature, x) in to and x not in rules]
        if ring: out.append("off: cycle " + ", ".join(ring))
        elif any((feature, x) in to and (x, x) in to for x in names): out.append("off: leads to cycle")
        else: out.append("off: missing " + ", ".join(gone) if gone else "on")
    return out


seen = {}
def case(id, hidden, rollouts, needs, calls, explanation=None):
    o = mod.Rollouts(list(rollouts), needs)
    got = [o.check(*c[:4], list(c[4])) for c in calls]
    if len(rollouts) <= 30: assert got == brute(rollouts, needs, calls), id
    for g in got: seen[g[:10]] = seen.get(g[:10], 0) + 1
    t = {"id": id, "hidden": hidden, "ctorArgs": [rollouts, needs], "calls": [{"method": "check", "args": list(c)} for c in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, extra, lines, calls, tidy):
    names = [f"f{i}" for i in range(n)] + [f"old-{i}" for i in range(extra)]
    version = lambda: ".".join(str(rng.choice([0, 1, 2, 9, 10])) for _ in range(rng.randint(1, 4)))
    rollouts = []
    for f in names[:n]:
        where = "*" if rng.random() < tidy else ",".join(rng.sample(["fr", "de", "it", "es"], rng.randint(1, 3)))
        rollouts.append(f"{f};{where};" + ",".join(f"{p}:{'0' if rng.random() < tidy else version()}" for p in rng.sample(["ios", "android", "web"], 3 if rng.random() < tidy else 2)))
    text = []
    for _ in range(lines):
        gap = lambda: " " * rng.choice([0, 0, 1, 2])
        text.append(gap() + rng.choice(names) + gap() + ":" + ",".join(gap() + rng.choice(names) + gap() for _ in range(rng.choice([1, 1, 2]))))
        if rng.random() < .15: text.append(rng.choice(["", "   ", "# f0: f1", "  # note"]))
    asks = []
    for _ in range(calls):
        f = rng.choice(names[:n])
        asks.append((f, rng.choice(["fr", "de", "it", "es"]), rng.choice(["ios", "android", "web"]), version(), rng.sample([x for x in names if x != f], rng.randint(0, 3))))
    return rollouts, "\n".join(text), asks


rng = random.Random(3)
free = lambda names: [f"{f};*;web:1" for f in names]
ask = lambda f, *active: (f, "fr", "web", "1", list(active))
layers = [[f"l{i}-{j}" for j in range(3)] for i in range(100)]
layered = "\n".join(f"{f}: {', '.join(layers[i + 1])}" for i in range(99) for f in layers[i])
tail = [f"t{i}" for i in range(440)]
ring = [f"r{i}" for i in range(50)]
tail_text = "\n".join([f"{a}: {b}" for a, b in zip(tail, tail[1:] + ring[:1])] + [f"{a}:{b}" for a, b in zip(ring, ring[1:] + ring[:1])])
tests = [
    case("s1", False, ["quiz;fr,de;ios:4.2,android:4.10", "maps;*;ios:4,android:4", "tours;*;ios:5", "audio;*;ios:5"],
         "# spring release\nquiz: login, maps\n\ntours: audio\naudio: tours, maps\n",
         [("quiz", "fr", "android", "4.9", ["login"]), ("quiz", "it", "ios", "4.1.9", []), ("quiz", "fr", "android", "4.10", ["login"]),
          ("quiz", "fr", "android", "4.10", []), ("tours", "it", "ios", "5.0", [])],
         "4.9 is lower than 4.10. maps is in rollouts, so quiz only misses login. tours and audio need each other; maps needs neither of them."),
    case("s2", False, free(["a", "b", "c", "d"]), "a: b\nb: c\nc: b\nc: d, x", [ask("a"), ask("b"), ask("d"), ask("a", "c"), ask("c", "b"), ask("c", "b", "x")],
         "b and c need each other, and a only needs b. If c is active, its needs do not matter, so nothing is in a cycle. If b is active, c still needs x, which is in neither list."),
    case("s3", False, ["scan;be,nl;ios:2,web:3.0.1"], " scan : scan-core,ar , ar\n  # scan: cake\nother:",
         [("scan", "be", "ios", "2.0", ["ar"]), ("scan", "nl", "web", "3", []), ("scan", "fr", "android", "9", []), ("scan", "fr", "web", "3.0.1.0", []), ("scan", "nl", "web", "3.1", ["scan-core", "ar"])],
         "scan-core is in neither list. 3 is lower than 3.0.1. Android is not listed for scan, so no version is new enough."),
    case("h-no-needs", True, free(["a"]), "", [ask("a"), ask("a", "b")]),
    case("h-needs-itself", True, free(["a", "b"]), "a:a\nb:a", [ask("a"), ask("b"), ask("b", "a")]),
    case("h-two-cycles-share", True, free(["a", "b", "c", "d", "e"]), "a: b, c\nb: a\nc: d\nd: a\nd: e\ne: e", [ask(f) for f in "abcde"] + [ask("a", "b"), ask("a", "d"), ask("c", "a", "e")]),
    case("h-shared-need", True, free(["a", "b", "c", "d"]), "a: b, c\nb: d\nc: d", [ask("a"), ask("d")]),
    case("h-cycle-before-missing", True, free(["a", "b", "c"]), "a: gone, b\nb: c, lost\nc: b", [ask("a"), ask("b"), ask("a", "c"), ask("a", "c", "lost"), ask("a", "b")]),
    case("h-missing-needs-ignored", True, free(["a", "b"]), "a: old\nold: a, older\nolder: old\nb: a", [ask("a"), ask("b"), ask("b", "old")]),
    case("h-name-order", True, free(["z", "b10", "b9", "b"]), "z: b9\nb9: b10\nb10: b\nb: z, q2\nb: q10, q-1", [ask("z"), ask("b", "z")]),
    case("h-versions", True, ["a;*;ios:1.2.3.4,android:0,web:1000000"], "", [("a", "fr", p, v, []) for p, v in
         [("ios", "1.2.3.4"), ("ios", "1.2.3"), ("ios", "1.2.4"), ("ios", "1.10"), ("ios", "1.2.3.10"), ("ios", "2"), ("android", "0.0.0.0"), ("web", "999999.1000000"), ("web", "1000000")]]),
]
for i, a in enumerate([(5, 2, 6, 40, .9), (8, 2, 9, 60, .9), (12, 3, 12, 80, .9), (20, 5, 22, 100, .95), (6, 1, 5, 60, .2)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests.append(case("h-layers", True, free([f for l in layers for f in l]), layered, [ask("l0-0"), ask("l0-1", "l50-0", "l50-1"), ask("l98-2"), ask("l0-2", *layers[1])]))
tests.append(case("h-long-tail", True, free(tail + ring), tail_text, [ask("t0"), ask("t439"), ask("r7"), ask("t0", "r0"), ask("r1", "r0"), ask("t3", "t400")]))
tests.append(case("h-large", True, *rand(rng, 500, 30, 480, 200, .97)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", seen)
