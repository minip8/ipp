class Solution:
    def highestWater(self, stones: list[list[int]], width: int, reach: int, energy: int) -> int:
        if width <= reach and width * width <= energy:
            return -2
        stones = sorted(stones, key=lambda s: s[0])
        at = [0] + [s[0] for s in stones] + [width]
        jumps = [b - a for a, b in zip(at, at[1:])]
        cost = sum(d * d for d in jumps)
        if max(jumps) > reach or cost > energy:
            return -1

        # Take the stones away from low to high; left and right are the neighbours still there.
        left = list(range(-1, len(at) - 1))
        right = list(range(1, len(at) + 1))
        for i in sorted(range(1, len(at) - 1), key=[0, *(s[1] for s in stones)].__getitem__):
            l, r = left[i], right[i]
            cost += 2 * (at[i] - at[l]) * (at[r] - at[i])
            if at[r] - at[l] > reach or cost > energy:
                return stones[i - 1][1]
            right[l], left[r] = r, l
        raise AssertionError("without stones the goat can cross, which was ruled out above")
