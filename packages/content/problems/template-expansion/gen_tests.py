"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a tokenizer that expands without remembering anything."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

import re


def brute(ops):
    values, out = {}, []

    def run(text, chain):
        parts = []
        for name, bare in re.findall(r"%([^%]*)%|([^%]+|%)", text):
            # findall gives an empty name both for "%%" and for plain text; plain text is never empty.
            if bare: parts.append(bare)
            elif not name: parts.append("%")
            elif name not in values: parts.append(f"%{name}%")
            elif name in chain: raise RecursionError
            else: parts.append(run(values[name], chain | {name}))
        return "".join(parts)

    for op in ops:
        if len(op) == 2: values[op[0]] = op[1]; out.append(None)
        else:
            try: out.append(run(op[0], frozenset()))
            except RecursionError: out.append("<cycle>")
    return out


def case(id, hidden, ops, explanation=None, check=True):
    """An op is (name, value) for set, or (text,) for expand."""
    o = mod.Templates()
    got = [o.set(*op) if len(op) == 2 else o.expand(*op) for op in ops]
    assert all(g is None or len(g) <= 10**5 for g in got), id
    if check: assert got == brute(ops), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [],
         "calls": [{"method": "set" if len(op) == 2 else "expand", "args": list(op)} for op in ops], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, names):
    ops = []
    def text(k):
        return "".join(rng.choice([f"%{rng.choice(names)}%", "%%", "%", "x", "a ", "7"][: 6]) if rng.random() < 0.5 else rng.choice("ab 1.") for _ in range(k))
    for _ in range(n):
        ops.append((rng.choice(names), text(rng.randint(0, 3))) if rng.random() < 0.5 else (text(rng.randint(1, 6)),))
    return ops


rng = random.Random(6)
tests = [
    case("s1", False, [("user", "Ada"), ("greeting", "Hello %user%"), ("%greeting%, 100%% sure about %topic%?",), ("user", "%greeting%"), ("%user%",)],
         "topic was never set, so it stays. At the end user refers to greeting, which refers back to user."),
    case("s2", False, [("a", "x"), ("b", "%a%%a%"), ("%b% %a%",)], "Using a name several times is not a cycle."),
    case("s3", False, [("a", "1"), ("%%a%% 50% off",), ("%%%a%",)],
         "%%a%% has two literal percent signs around a plain a, and the % after 50 has no partner."),
    case("h-self", True, [("a", "%a%"), ("a",), ("%a%",), ("%b%",)]),
    case("h-unused-cycle", True, [("a", "%b%"), ("b", "%a%"), ("c", "fine"), ("%c%",), ("%c% %a%",), ("b", "ok"), ("%c% %a%",)]),
    case("h-not-read-again", True, [("p", "%%"), ("a", "v"), ("%p%a%p%",)]),
    case("h-empty", True, [("",), ("%",), ("%%",), ("%%%",), ("a", ""), ("[%a%]".replace("[", "-").replace("]", "-"),)]),
    case("h-diamond", True, [("d", "z"), ("b", "%d%1"), ("c", "%d%2"), ("a", "%b%%c%%d%"), ("%a%",)]),
]
for i, (n, names) in enumerate([(30, ["a", "b"]), (60, ["a", "b", "c", "d"]), (120, list("abcdefgh")), (200, list("abcdefghijklmnop"))]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, n, names)))
word = lambda i: "n" + "".join(chr(97 + i // 26 ** k % 26) for k in range(3))
tests.append(case("h-chain", True, [(word(i), f"%{word(i + 1)}%.") for i in range(199)] + [(word(199), "end"), (f"%{word(0)}%",)]))
tests.append(case("h-doubling", True, [(word(i), f"%{word(i + 1)}%%{word(i + 1)}%") for i in range(16)] + [(word(16), "q"), (f"%{word(0)}%",)]))
tests.append(case("h-doubling-empty", True, [(word(i), f"%{word(i + 1)}%%{word(i + 1)}%") for i in range(150)] + [(word(150), ""), (f"-%{word(0)}%-",)], check=False))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
