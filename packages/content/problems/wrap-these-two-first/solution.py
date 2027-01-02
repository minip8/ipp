import heapq
from concurrent.futures import ThreadPoolExecutor
from typing import Callable


class Solution:
    def firstTwo(self, orders: list[int], atOnce: int, arrival: Callable[[int], int]) -> list[int]:
        def look_up(order: int) -> float:
            try:
                return arrival(order)
            except Exception:
                return float("inf")

        with ThreadPoolExecutor(max_workers=atOnce) as pool:
            minutes = list(pool.map(look_up, orders))  # in the order of the list, whoever is done first
        first = heapq.nsmallest(2, range(len(orders)), key=lambda i: (minutes[i], i))
        return [orders[i] for i in first]
