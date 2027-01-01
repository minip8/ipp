class Solution:
    def arrange(self, houses: list[int]) -> list[int]:
        houses.sort(key=lambda h: (h % 2, h))
        return houses
