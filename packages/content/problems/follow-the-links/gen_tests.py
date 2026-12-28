"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against rewriting the path one link at a time."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(current, target, links):
    """Puts a link's destination in front of the rest of the path; gives up after very many links."""
    links = dict(links)
    todo = ([] if target[0] == "/" else current.split("/")) + target.split("/")
    at, steps = "", 0
    while todo:
        name, *todo = todo
        if name in ("", "."): continue
        if name == "..": at = at.rpartition("/")[0]; continue
        at += "/" + name
        if at in links:
            steps += 1
            if steps > 3000: return ""
            todo = links[at].split("/") + todo; at = ""
    return at or "/"


def case(id, hidden, current, target, links, explanation=None):
    places = {p for p, _ in links}
    for p in places | {current}:
        assert not any(p.startswith(q + "/") for q in places) and (p != current or p not in places), id
    got = mod.Solution().changeDirectory(current, target, [list(l) for l in links])
    assert got == brute(current, target, links), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "changeDirectory", "args": [current, target, links]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, names, n_links, length):
    path = lambda k, extra: "/".join(rng.choice(names + extra) for _ in range(k))
    links = {}
    for _ in range(n_links * 20):
        p = "/" + path(rng.randint(1, 3), [])
        if len(links) < n_links and not any(p == q or p.startswith(q + "/") or q.startswith(p + "/") for q in links):
            links[p] = "/" + path(rng.randint(0, 3), ["..", "."])
    free = [c for c in ("/" + path(rng.randint(1, 3), []) for _ in range(20))
            if not any(c == q or c.startswith(q + "/") for q in links)]
    current = free[0] if free else "/"
    return current, rng.choice(["", "/"]) + path(length, ["..", "..", ".", ""]) + "/x", [list(l) for l in links.items()]


rng = random.Random(10)
tests = [
    case("s1", False, "/home/ada", "../bob/docs//work/..", [["/home/bob/docs", "/data/shared"]], "The link is followed as soon as it is reached; work and .. then cancel out."),
    case("s2", False, "/a", "/b/../c", [["/b", "/x/y"]], "/b leads to /x/y, whose parent is /x."),
    case("s3", False, "/", "p", [["/p", "/q/z"], ["/q", "/p"]], "Resolving /p needs /q, which needs /p again."),
    case("h-root", True, "/", "../../..", []),
    case("h-stay", True, "/a/b", ".", []),
    case("h-dots", True, "/a", ".../..b/./...", [["/a/...", "/a/dots"]]),
    case("h-prefix", True, "/a", "bc/d", [["/a/b", "/no"]]),
    case("h-twice", True, "/a", "l/../../a/l/m", [["/a/l", "/a/t"]]),
    case("h-to-root", True, "/a/b", "../r/a/c", [["/a/r", "/"]]),
    case("h-self", True, "/a", "l", [["/a/l", "/a/l"]]),
    case("h-inside-itself", True, "/a", "l/x", [["/a/l", "/a/l/y"]]),
    case("h-cycle-not-reached", True, "/a", "b", [["/p", "/q"], ["/q", "/p"]]),
    case("h-chain", True, "/", "l0/end", [[f"/l{i}", f"/l{i + 1}/.."] for i in range(99)] + [["/l99", "/deep/er/still"]]),
    case("h-long", True, "/s", "/".join(["a", ".."] * 199 + ["b"]), []),
]
left = {True: 7, False: 7}  # as many cycles as not
for _ in range(2000):
    c = rand(rng, list("abcd")[: rng.randint(2, 4)], rng.randint(2, 6), rng.randint(3, 25))
    cycle = brute(*c) == ""
    if left[cycle]:
        left[cycle] -= 1
        tests.append(case(f"h-rand-{'cycle' if cycle else 'ok'}-{left[cycle]}", True, *c))
assert not any(left.values())
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
