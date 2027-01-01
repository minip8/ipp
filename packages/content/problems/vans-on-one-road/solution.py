from heapq import heapify, heapreplace


class Solution:
    def shortestDriving(self, vans: list[int], drops: list[int]) -> int:
        places = list(vans)
        heapify(places)
        total = sum(drops)
        for drop in drops:
            total += heapreplace(places, drop)  # the closest van drives back, then out to the drop
        return total
