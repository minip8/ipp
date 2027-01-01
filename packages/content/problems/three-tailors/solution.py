class Solution:
    def earliestFinish(self, garments: list[list[list[int]]]) -> int:
        # fastest_left[g][s]: garment g from step s on, every step by its fastest tailor
        fastest_left = []
        for steps in garments:
            left = [0]
            for times in reversed(steps):
                left.append(left[-1] + min(times))
            fastest_left.append(left[::-1])

        best = float("inf")
        visited = set()

        def search(next_step, ready, free):
            """next_step and ready are per garment, free is per tailor; all three are tuples.

            Steps are added in order of their starts, so a time before the last start is as good as
            the last start itself. Raising all of them to it makes equal situations look equal."""
            nonlocal best
            left = [fastest_left[g][s] for g, s in enumerate(next_step)]
            if not any(left):
                best = min(best, max(free))
                return
            chain = max(r + l for r, l in zip(ready, left) if l)
            load = -(-(sum(free) + sum(left)) // 3)
            if max(chain, load, max(free)) >= best:
                return
            state = (next_step, ready, free)
            if state in visited:
                return
            visited.add(state)

            choices = []
            for g, s in enumerate(next_step):
                if s < len(garments[g]):
                    for t in range(3):
                        start = max(ready[g], free[t])
                        choices.append((start + garments[g][s][t], start, g, t))
            for end, start, g, t in sorted(choices):
                new_step = next_step[:g] + (next_step[g] + 1,) + next_step[g + 1:]
                new_ready = [max(r, start) for r in ready]
                # A finished garment holds nothing up, and the tailor's free time records its end.
                new_ready[g] = end if new_step[g] < len(garments[g]) else 0
                new_free = [max(f, start) for f in free]
                new_free[t] = end
                for h, s in enumerate(new_step):
                    if s == len(garments[h]):
                        new_ready[h] = 0
                search(new_step, tuple(new_ready), tuple(new_free))

        n = len(garments)
        search((0,) * n, (0,) * n, (0, 0, 0))
        return best
