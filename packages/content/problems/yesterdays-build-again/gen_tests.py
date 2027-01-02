"""Writes tests.json for yesterdays-build-again. Model keeps a plain list of everything that was ever built, as full
descriptions, and compares them one by one; solution.py must agree. Run: python3 gen_tests.py"""
import json
import pathlib
import random
import re

from solution import BuildServer

here = pathlib.Path(__file__).parent
rng = random.Random(358)


def number(lines):
    data = "\n".join(lines)
    return (7 * pow(131, len(data), 1000000007)
            + sum(ord(c) * pow(131, len(data) - 1 - i, 1000000007) for i, c in enumerate(data))) % 1000000007


class Model:
    def __init__(self, compiler):
        self.compiler, self.files, self.targets = compiler, {}, {}
        self.built = []  # [description, artifact]

    def setCompiler(self, v):
        self.compiler = v

    def setFile(self, path, text):
        self.files[path] = text

    def setTarget(self, name, sources, deps, flags):
        self.targets[name] = (sources, deps, flags)

    def order(self, name, seen):
        if name not in seen:
            for d in self.targets[name][1]:
                self.order(d, seen)
            seen.append(name)  # after everything it needs
        return seen

    def build(self, name):
        log, result = [], {}
        for t in self.order(name, []):
            sources, deps, flags = self.targets[t]
            result[t] = None
            if None in [result[d] for d in deps]:
                log.append("skip " + t)
                continue
            what = (t, self.compiler, tuple(flags), tuple((p, self.files[p]) for p in sources),
                    tuple(result[d] for d in deps))
            old = [a for w, a in self.built if w == what]
            log.append(f"fetch {t}: {'hit' if old else 'miss'}")
            if old:
                result[t] = old[0]
                continue
            bare = [(p, re.sub("#.*", "", self.files[p])) for p in sources]
            wrong = [p for p, s in bare if "error" in s]
            log.append(f"compile {t}: " + ("error in " + wrong[0] if wrong else "ok"))
            if not wrong:
                log.append(f"package {t}: ok")
                result[t] = number([t, self.compiler, "".join(f + " " for f in flags)] + [f"{p}={s}" for p, s in bare]
                                   + [f"{d}={result[d]}" for d in deps])
                self.built.append((what, result[t]))
        return log + [f"{name} = {'nothing' if result[name] is None else result[name]}"]


def case(cid, compiler, calls, explanation=None):
    assert len(calls) <= 500 and len({a[0] for n, *a in calls if n == "setTarget"}) <= 100
    model, real = Model(compiler), BuildServer(compiler)
    expected = []
    for name, *args in calls:
        if name == "setFile":
            assert re.fullmatch(r"[a-z0-9/]+\.c", args[0]) and re.fullmatch("[a-z0-9 #]*", args[1])
        if name == "setTarget":
            assert args[0].isalnum() and all(re.fullmatch(r"-[^ \n]*", f) for f in args[3])
        want, got = getattr(model, name)(*args), getattr(real, name)(*args)
        assert want == got, (cid, name, args, want, got)
        expected.append(want)
    t = {"id": cid, "hidden": explanation is None, "ctorArgs": [compiler],
         "calls": [{"method": n, "args": a} for n, *a in calls], "expected": expected}
    if explanation:
        t["explanation"] = explanation
    return t


def rand_case(cid, size, n, texts=("x", "y", "x#a", "x#error", "error", "", "xb")):
    names = [f"t{i}" for i in range(size)]
    paths = [f"f{i}.c" for i in range(size + 1)]
    calls = [("setFile", p, rng.choice(texts[:3])) for p in paths]

    def target(i):
        return ("setTarget", names[i], rng.sample(paths, rng.randint(0, min(3, len(paths)))),
                rng.sample(names[:i], rng.randint(0, min(i, 3))), rng.choice([[], ["-a"], ["-b"], ["-a", "-b"], ["-b", "-a"], ["-a-b"]]))

    calls += [target(i) for i in range(size)]
    while len(calls) < n:
        r = rng.random()
        if r < 0.5:
            calls.append(("build", names[-1 if rng.random() < 0.6 else rng.randrange(size)]))
        elif r < 0.85:
            calls.append(("setFile", rng.choice(paths), rng.choice(texts)))
        elif r < 0.97:
            calls.append(target(rng.randrange(size)))
        else:
            calls.append(("setCompiler", rng.choice(["v1", "v2"])))
    return case(cid, "v1", calls)


for _ in range(800):
    rand_case("x", rng.randint(1, 4), 40)

F, T, B = "setFile", "setTarget", "build"
BASE = [(F, "lib.c", "add"), (F, "main.c", "run"), (T, "lib", ["lib.c"], [], []), (T, "app", ["main.c"], ["lib"], ["-fast"])]
tests = [
    case("s1-built-twice", "v1", BASE + [(B, "app"), (B, "app")],
         "The first build finds nothing in the cache. In the second nothing has changed, so both targets come from the cache."),
    case("s2-changed-library", "v1", BASE + [(B, "app"), (F, "lib.c", "add faster"), (B, "app")],
         "The library is compiled again and gets another artifact. The program contains the library, so it has to be built again too."),
    case("s3-error", "v1", BASE + [(F, "lib.c", "error"), (B, "app"), (B, "lib"), (F, "lib.c", "add"), (B, "app")],
         "The library does not compile, so the program is skipped. The second build tries to compile it again, because only successful builds are in the cache. Then the file is repaired."),
    case("flags", "v1", BASE + [(B, "app"), (T, "app", ["main.c"], ["lib"], ["-small"]), (B, "app"),
                                (T, "app", ["main.c"], ["lib"], []), (B, "app"), (T, "app", ["main.c"], ["lib"], ["-fast"]),
                                (B, "app")]),
    case("flags-order-and-borders", "v1", [(F, "a.c", "x")] + [c for f in (["-a", "-b"], ["-b", "-a"], ["-a-b"], ["-a", "-b"])
                                                              for c in ((T, "app", ["a.c"], [], f), (B, "app"))]),
    case("borders-in-files", "v1", [(F, "a.c", "xb"), (F, "b.c", ""), (F, "ab.c", "x"),
                                    (T, "app", ["a.c", "b.c"], [], []), (B, "app"), (F, "a.c", "x"), (F, "b.c", "b"), (B, "app"),
                                    (F, "a.c", ""), (F, "b.c", "xb"), (B, "app")]),
    case("text-moves-between-files", "v1", [(F, "b.c", "1"), (F, "1b.c", ""), (F, "a.c", ""), (T, "app", ["a.c", "1b.c"], [], []),
                                            (B, "app"), (F, "a.c", "1"), (F, "b.c", ""), (T, "app", ["a.c", "b.c"], [], []), (B, "app")]),
    case("back-again", "v1", BASE + [(B, "app"), (F, "lib.c", "new"), (B, "app"), (F, "lib.c", "add"), (B, "app"), (B, "lib")]),
    case("compiler", "v1", BASE + [(B, "app"), ("setCompiler", "v2"), (B, "app"), ("setCompiler", "v1"), (B, "app")]),
    case("comments", "v1", BASE + [(F, "lib.c", "add#1"), (B, "app"), (F, "lib.c", "add#error"), (B, "app"), (F, "lib.c", "add"),
                                   (B, "app"), (F, "main.c", "run#"), (B, "app")]),
    case("same-files-two-names", "v1", [(F, "a.c", "x"), (T, "one", ["a.c"], [], []), (T, "two", ["a.c"], [], []),
                                        (T, "both", [], ["one", "two"], []), (B, "both"), (T, "both", [], ["two", "one"], []),
                                        (B, "both")]),
    case("diamond-with-error", "v1",
         [(F, "a.c", "x"), (F, "b.c", "error"), (F, "c.c", "ok"), (T, "base", ["a.c"], [], []), (T, "left", ["b.c", "b.c"], ["base"], []),
          (T, "right", ["c.c"], ["base"], []), (T, "top", ["a.c"], ["left", "right"], []), (T, "roof", [], ["top", "base"], []),
          (B, "roof"), (B, "roof"), (F, "b.c", "fine"), (B, "roof"), (F, "a.c", "error"), (B, "roof"), (B, "left")]),
    case("chain", "v1", [(F, "a.c", "x"), (T, "t0", ["a.c"], [], [])]
         + [(T, f"t{i}", [], [f"t{i - 1}"], ["-g"]) for i in range(1, 100)]
         + [(B, "t99"), (F, "a.c", "y"), (B, "t99"), (B, "t50"), (F, "a.c", "x"), (B, "t99")]),
    rand_case("random-small", 3, 150),
    rand_case("random-medium", 8, 300),
    rand_case("random-large", 25, 400),
]
(here / "tests.json").write_text("[\n" + ",\n".join(json.dumps(t, separators=(",", ":")) for t in tests) + "\n]\n")
print(len(tests), "tests")
