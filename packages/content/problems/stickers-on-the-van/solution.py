from collections import Counter

WIDE = 4_000_000_007  # more than the range of y, so every point has its own key
# One of each two opposite neighbours within 2 cm, so that no pair is counted twice.
STEPS = [dx * WIDE + dy for dx in range(3) for dy in range(-2, 3) if (dx, dy) > (0, 0)]


class Solution:
    def touchingPairs(self, centres: list[list[int]]) -> int:
        # Sorted only for speed: neighbours are then close together in memory.
        stickers = Counter([x * WIDE + y for x, y in sorted(centres)])
        pairs = sum(count * (count - 1) // 2 for count in stickers.values())
        for step in STEPS:
            for key, count in stickers.items():
                if key + step in stickers:
                    pairs += count * stickers[key + step]
        return pairs
