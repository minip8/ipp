"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against growing the set of opened pages until nothing changes, with the standard URL parser."""
import json, random, importlib.util, pathlib
from urllib.parse import urldefrag, urlsplit

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(start, pages):
    exists = {p[0] for p in pages}
    opened = {urldefrag(start).url} & exists
    for _ in range(len(pages) + 1):
        more = {urldefrag(l).url for p in pages if p[0] in opened for l in p[1:] if urlsplit(l).netloc == urlsplit(start).netloc}
        opened |= more & exists
    return sorted(opened)


def case(id, hidden, start, pages, explanation=None):
    got = mod.Solution().crawl(start, [list(p) for p in pages])
    if len(pages) <= 200: assert got == brute(start, pages), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "crawl", "args": [start, pages]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, hosts, links, broken):
    names = [f"{rng.choice(['http', 'https'])}://{rng.choice(hosts)}{rng.choice(['/', '?p=', '/a/', '/?q='])}{i}" for i in range(n + broken)]
    listed = names[:n]
    rng.shuffle(listed)
    pages = [[p] + [rng.choice(names) + rng.choice(["", "", "#", "#x", "#a/b?c#d"]) for _ in range(rng.randint(0, links))] for p in listed]
    return listed[0] + rng.choice(["", "#s"]), pages


rng = random.Random(42)
F = "http://fern.org"
LIKE = ["fern.org", "fern.org.evil.net", "shop.fern.org", "fern.or", "afern.org"]
tests = [
    case("s1", False, F + "/#top", [[F + "/", F + "/soil#ph", "http://moss.net/", F + "/old"], [F + "/soil", F + "/#news", "https://fern.org/pots"],
         ["https://fern.org/pots"], ["http://moss.net/", F + "/hidden"], [F + "/hidden"]],
         "The start page links to soil, which links to pots. The old page does not exist, and the hidden one is linked only from moss.net."),
    case("s2", False, F + "/a", [[F + "/a", F + ".evil.net/a", "http://shop.fern.org/a", "http://moss.net/?to=" + F + "/b"], [F + ".evil.net/a"], ["http://shop.fern.org/a"],
         ["http://moss.net/?to=" + F + "/b"], [F + "/b"]], "All three links lead to other hosts: fern.org.evil.net, shop.fern.org and moss.net."),
    case("s3", False, F, [[F + "/", F], [F, F + "?page=2", F + "#menu"], [F + "?page=2", F + "/"]],
         "All three addresses have the host fern.org. They differ as strings, so they are three pages."),
    case("h-no-pages", True, F + "/", []),
    case("h-start-broken", True, F + "/x", [[F + "/", F + "/x"], [F + "/y", F + "/"]]),
    case("h-self-link", True, F + "/#a#b", [[F + "/", F + "/#a", F + "/#b", F + "/", F + "/#"]]),
    case("h-slash-in-fragment", True, F + "#x/y", [[F, F + "#http://moss.net/", "http://moss.net#" + F + "/", F + "?u=http://moss.net/#z"],
         [F + "?u=http://moss.net/", F + "/p?q=1"], [F + "/p?q=1", F + "/p?q=2"], [F + "/p?q=2"], ["http://moss.net", F + "/no"], [F + "/no"]]),
    case("h-scheme", True, "https://fern.org/", [[F + "/", "https://fern.org/b"], ["https://fern.org/", F + "/"], ["https://fern.org/b"]]),
    case("h-order", True, F + "/", [[F + "/"] + [F + "/" + s for s in ("b", "a_", "a-", "a/b", "a.b", "10", "9", "a", "a?b", "a=b")]]
         + [[F + "/" + s] for s in ("a", "a=b", "9", "10", "a?b", "a.b", "a/b", "a-", "a_", "b")]),
]
for i, a in enumerate([(6, LIKE[:2], 3, 1), (25, LIKE[:2], 3, 3), (60, LIKE, 8, 10), (150, LIKE[:1], 2, 20), (200, LIKE, 9, 20)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
chain = [[f"http://a.io/{i}", f"http://a.io/{i + 1}", f"http://a.io/{i // 2}#t"] for i in range(1200)]
tests.append(case("h-chain", True, "http://a.io/0", chain))
tests.append(case("h-large", True, *rand(rng, 400, ["a.io"], 9, 30)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
