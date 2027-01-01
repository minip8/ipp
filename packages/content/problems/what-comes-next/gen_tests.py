"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a list of every sighting that is rebuilt for each query."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(sentences, method, word, arg=None):
    seen = []
    for s in sentences:
        words = s.split()
        seen += [words[i] for i in range(1, len(words)) if words[i - 1] == word]
    line = sorted(sorted(seen), key=seen.count, reverse=True)  # stable, so equal counts stay alphabetical
    if method == "sample": return line[arg % len(line)] if line else ""
    ranked = [w for i, w in enumerate(line) if i == 0 or line[i - 1] != w]
    if method == "top": return ranked[:arg]
    return ranked[0] if ranked else ""


def case(id, hidden, sentences, queries, explanation=None):
    o = mod.NextWords(list(sentences))
    got = [getattr(o, m)(*a) for m, *a in queries]
    if sum(len(s) for s in sentences) <= 3000:
        for q, g in zip(queries, got): assert g == brute(sentences, *q), (id, q)
    t = {"id": id, "hidden": hidden, "ctorArgs": [sentences], "calls": [{"method": m, "args": a} for m, *a in queries], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand_queries(rng, vocab, n):
    out = []
    for _ in range(n):
        w = rng.choice(vocab); m = rng.choice(["predict", "top", "sample", "sample"])
        out.append([m, w] + ([rng.randint(1, 10)] if m == "top" else [rng.randint(0, 10**9)] if m == "sample" else []))
    return out


def names(rng, n, most):
    return sorted({"".join(rng.choice("abcdefghijklmnopqrstuvwxyz") for _ in range(rng.randint(1, most))) for _ in range(n)})


def rand(rng, n_words, n_sentences, longest, n_queries):
    vocab = names(rng, n_words, 5)
    weights = [1 / (i + 1) for i in range(len(vocab))]
    sentences = [" ".join(rng.choices(vocab, weights, k=rng.randint(1, longest))) for _ in range(n_sentences)]
    return sentences, rand_queries(rng, vocab + ["unknownword"], n_queries)


rng = random.Random(327)
tests = [
    case("s1", False, ["we eat rice", "we eat soup", "they eat rice and we sleep"],
         [["predict", "eat"], ["top", "we", 5], ["top", "eat", 1], ["sample", "eat", 1], ["sample", "eat", 5], ["predict", "soup"]],
         "After eat: rice twice, soup once, so the list for sample is rice, rice, soup. After we: eat twice, sleep once. Nothing follows soup."),
    case("s2", False, ["red fox", "red ant", "red cat", "red cat", "ant"],
         [["top", "red", 3], ["predict", "red"]] + [["sample", "red", r] for r in range(5)] + [["top", "ant", 2]],
         "cat was seen twice and comes first; ant and fox were seen once each and are ranked alphabetically. The last sentence has one word, and the ant before it ends its sentence, so ant has no successors."),
    case("s3", False, ["go go go stop", "stop go"], [["predict", "go"], ["sample", "go", 2], ["predict", "stop"], ["sample", "no", 7]],
         "go is followed by go twice and by stop once. The stop that ends the first sentence is not followed by the stop that starts the second. no never occurs."),
    case("h-single-words", True, ["a", "b", "a"], [["predict", "a"], ["top", "b", 10], ["sample", "a", 0], ["sample", "zzz", 10**9]]),
    case("h-prefix-names", True, ["x ab", "x a", "x abc", "x b", "x aa"], [["top", "x", 10], ["predict", "x"]] + [["sample", "x", r] for r in range(6)]),
    case("h-late-winner", True, ["p z y x y x x q p z"] + ["p m"] * 3 + ["p b"] * 3, [["top", "p", 2], ["predict", "p"], ["predict", "x"], ["top", "x", 3], ["predict", "y"]] + [["sample", "p", r] for r in range(9)]),
    case("h-one-successor", True, ["tick tock"] * 30, [["sample", "tick", r] for r in (0, 1, 29, 30, 31, 10**9)] + [["top", "tick", 10], ["predict", "tock"]]),
    case("h-long-words", True, ["abcdefghijkl abcdefghijkm abcdefghijkl abcdefghijkl"], [["top", "abcdefghijkl", 2], ["sample", "abcdefghijkl", 1], ["predict", "abcdefghijkm"]]),
]
for i, a in enumerate([(5, 20, 8, 60), (12, 60, 6, 120), (30, 40, 15, 150), (100, 30, 20, 150), (4, 5, 100, 100)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests.append(case("h-many-words", True, *rand(rng, 800, 500, 20, 500)))
hub = [w for w in names(rng, 7000, 4) if w != "the"]
rng.shuffle(hub)
line = " ".join("the " + w for w in hub + rng.choices(hub[:200], k=600))
tests.append(case("h-large", True, [line], rand_queries(rng, ["the"] * 19 + hub[:1], 1600)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
