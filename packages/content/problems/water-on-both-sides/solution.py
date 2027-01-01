class Solution:
    def withView(self, heights: list[int]) -> list[int]:
        lake, highest = [], 0
        for i, h in enumerate(heights):
            if h > highest:
                lake.append(i)
                highest = h
        sea, highest = [], 0
        for i in range(len(heights) - 1, -1, -1):
            if heights[i] > highest:
                sea.append(i)
                highest = heights[i]
        if sea[-1] == lake[-1]:  # the only block of the greatest height sees both
            sea.pop()
        return lake + sea[::-1]
