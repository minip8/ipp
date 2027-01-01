class Solution:
    def levelsAfter(self, blocks: list[int], drips: int, tap: int) -> list[int]:
        levels = list(blocks)

        def resting_place(step: int) -> int:
            best = at = tap
            while 0 <= at + step < len(levels) and levels[at + step] <= levels[at]:
                at += step
                if levels[at] < levels[best]:
                    best = at
            return best

        for _ in range(drips):
            place = resting_place(-1)
            if place == tap:
                place = resting_place(1)
            levels[place] += 1
        return levels
