class Solution:
    def cheapestTrip(self, out: list[int], back: list[int], nights: int) -> int:
        cheapest_out = best = float("inf")
        for day in range(nights, len(back)):
            cheapest_out = min(cheapest_out, out[day - nights])
            best = min(best, cheapest_out + back[day])
        return -1 if best == float("inf") else best
