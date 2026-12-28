class Solution:
    def arrivals(self, children: list[int], parent: int, turns: list[int], kitchen: int, seconds: int) -> int:
        at = list(children)
        now, facing_left = 0, True
        for turn in turns + [seconds]:
            d = min(turn, seconds) - now
            if facing_left:
                # In front: the parent needs parent - p seconds to pass, and the child walks after that.
                at = [p + d if p >= parent else max(p, 2 * p + d - parent) for p in at]
                parent -= d
            else:
                # In front: the child waits for the parent and then walks alongside.
                at = [p + d if p <= parent else max(p, parent + d) for p in at]
                parent += d
            now += d
            facing_left = not facing_left
        return sum(p >= kitchen for p in at)
