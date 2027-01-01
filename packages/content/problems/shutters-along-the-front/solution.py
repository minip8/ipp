class Solution:
    def afterTheDraw(self, shutters: str, tickets: list[int]) -> str:
        huts = len(shutters)
        top = max(tickets)
        drawn = [0] * (top + 1)
        for t in tickets:
            drawn[t] += 1

        is_open = [c == "1" for c in shutters]
        composite = [False] * (top + 1)
        for p in range(2, top + 1):
            if composite[p]:
                continue
            walks = 0
            for m in range(p, top + 1, p):
                composite[m] = True
                walks += drawn[m]
            if walks % 2:
                for hut in range(p, huts + 1, p):
                    is_open[hut - 1] = not is_open[hut - 1]
        return "".join("1" if o else "0" for o in is_open)
