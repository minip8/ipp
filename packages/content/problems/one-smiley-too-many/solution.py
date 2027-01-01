class Solution:
    def repair(self, message: str) -> str:
        kept = []
        opened = closed = 0
        for c in message:
            if c == "(":
                opened += 1
            elif c == ")":
                if closed == opened:
                    continue
                closed += 1
            kept.append(c)
        # Only the first `closed` opening ones have a partner to spare.
        result = []
        for c in kept:
            if c == "(":
                if closed == 0:
                    continue
                closed -= 1
            result.append(c)
        return "".join(result)
