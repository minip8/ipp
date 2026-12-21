MOD = 10**9 + 7


def rev(x: int) -> int:
    r = 0
    while x:
        r = r * 10 + x % 10
        x //= 10
    return r


class Solution:
    def countBalancedPairs(self, nums: list[int]) -> int:
        seen: dict[int, int] = {}
        pairs = 0
        for x in nums:
            key = x - rev(x)
            c = seen.get(key, 0)
            pairs += c
            seen[key] = c + 1
        return pairs % MOD
