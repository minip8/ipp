class Solution:
    def mostCones(self, scoops: list[int]) -> int:
        total = sum(scoops)
        first = second = 0  # the two largest counts
        for s in scoops:
            if s > first:
                first, second = s, first
            elif s > second:
                second = s
        return min(total // 3, (total - first) // 2, total - first - second)
