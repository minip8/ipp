class Solution:
    def mostCoins(self, crates: list[int], buyers: int) -> int:
        levels = sorted(crates, reverse=True) + [0]
        coins = 0
        for i in range(len(crates)):
            top, width = levels[i], i + 1  # the first `width` crates now all hold `top`
            steps = top - levels[i + 1]
            if steps * width >= buyers:
                steps, rest = divmod(buyers, width)
                return coins + width * steps * (2 * top - steps + 1) // 2 + rest * (top - steps)
            coins += width * steps * (2 * top - steps + 1) // 2
            buyers -= steps * width
        return coins
