import re


class Solution:
    def describe(self, threads: str) -> str:
        if not re.fullmatch(r"[A-Z]>[A-Z]( [A-Z]>[A-Z])*", threads):
            return "bad format"
        pairs = [(t[0], t[2]) for t in threads.split(" ")]
        if len(set(pairs)) < len(pairs):
            return "duplicate"

        below, above = {}, {}
        for upper, lower in pairs:
            below.setdefault(upper, []).append(lower)
            above.setdefault(lower, []).append(upper)
        if any(len(pieces) > 2 for pieces in below.values()):
            return "too many"
        tops = [piece for piece in below if piece not in above]
        if len(tops) > 1:
            return "two tops"
        if not tops or any(len(pieces) > 1 for pieces in above.values()):
            return "loop"

        reached = 0

        def text(piece):
            nonlocal reached
            reached += 1
            if piece not in below:
                return piece
            return piece + "[" + ",".join(text(p) for p in sorted(below[piece])) + "]"

        result = text(tops[0])
        return result if reached == len(below.keys() | above.keys()) else "loop"
