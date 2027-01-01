class Solution:
    def winningDraws(self, hand: list[int]) -> list[int]:
        count = [0] * 12  # two spare places, so that a run may start at 8 or 9 and fail there
        for tile in hand:
            count[tile] += 1
        draws = []
        for tile in range(1, 10):
            if count[tile] == 4:
                continue
            count[tile] += 1
            if self.wins(count):
                draws.append(tile)
            count[tile] -= 1
        return draws

    def wins(self, count: list[int]) -> bool:
        for pair in range(1, 10):
            if count[pair] >= 2:
                left = count[:]
                left[pair] -= 2
                if self.all_groups(left):
                    return True
        return False

    def all_groups(self, left: list[int]) -> bool:
        for tile in range(1, 10):
            # Three equal runs are also three groups of equal tiles, so 0, 1 or 2 runs are enough.
            runs = left[tile] % 3
            left[tile + 1] -= runs
            left[tile + 2] -= runs
            if left[tile + 1] < 0 or left[tile + 2] < 0:
                return False
        return True
