class Solution:
    def mergeTimes(self, a: list[int], b: list[int], c: list[int]) -> list[int]:
        lists = (a, b, c)
        at = [0, 0, 0]
        merged = []
        while True:
            fronts = [times[i] for times, i in zip(lists, at) if i < len(times)]
            if not fronts:
                return merged
            smallest = min(fronts)
            merged.append(smallest)
            for k, times in enumerate(lists):
                while at[k] < len(times) and times[at[k]] == smallest:
                    at[k] += 1
