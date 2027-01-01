import heapq


class Solution:
    def fewestPutOff(self, flour: list[int]) -> int:
        store = put_off = 0
        bakes = []  # negative amounts, so the largest bake is on top
        for change in flour:
            store += change
            if change < 0:
                heapq.heappush(bakes, change)
            if store < 0:
                store -= heapq.heappop(bakes)
                put_off += 1
        return put_off
