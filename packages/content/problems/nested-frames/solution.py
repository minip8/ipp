from bisect import bisect_left


class Solution:
    def longestNest(self, frames: list[list[int]]) -> int:
        # Shorter side first; equal widths come with the height descending, so only one can be used.
        sides = sorted((min(f), -max(f)) for f in frames)
        smallest = []  # smallest[k]: least height that ends a nest of k + 1 frames
        for _, negated in sides:
            height = -negated
            k = bisect_left(smallest, height)
            if k == len(smallest):
                smallest.append(height)
            else:
                smallest[k] = height
        return len(smallest)
