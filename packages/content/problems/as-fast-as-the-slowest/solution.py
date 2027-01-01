class Solution:
    def bestSpeed(self, speed: list[int], price: list[int], budget: int) -> int:
        stations = list(zip(speed, price))

        def affordable(target: int) -> bool:
            # (target - 1) // s is the number of machines to add to the first one
            return sum([(target - 1) // s * p for s, p in stations]) <= budget

        low = min(speed)  # reached without buying anything
        high = min(s * (budget // p + 1) for s, p in stations)  # the whole budget for one station
        while low < high:
            middle = (low + high + 1) // 2
            if affordable(middle):
                low = middle
            else:
                high = middle - 1
        return low
