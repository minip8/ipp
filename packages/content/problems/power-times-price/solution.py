class Solution:
    def totalCost(self, power: list[list[int]], price: list[list[int]]) -> int:
        total = i = j = 0
        power_left, price_left = power[0][1], price[0][1]  # seconds left in runs i and j
        while True:
            step = min(power_left, price_left)
            total += power[i][0] * price[j][0] * step
            power_left -= step
            price_left -= step
            if power_left == 0:
                i += 1
                if i == len(power):
                    return total  # both lists cover the same time, so price ends here too
                power_left = power[i][1]
            if price_left == 0:
                j += 1
                price_left = price[j][1]
