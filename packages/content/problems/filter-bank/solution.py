from operator import mul


class Solution:
    def applyFilters(
        self, image: list[list[list[int]]], filters: list[list[list[list[int]]]], stride: int, padding: int
    ) -> list[list[list[int]]]:
        R, S = len(filters[0][0]), len(filters[0][0][0])
        side = [0] * padding
        edge = [[0] * (len(image[0][0]) + 2 * padding) for _ in range(padding)]
        padded = [edge + [side + row + side for row in channel] + edge for channel in image]
        flat = [[w for channel in f for row in channel for w in row] for f in filters]

        out: list[list[list[int]]] = [[] for _ in filters]
        for y in range(0, len(padded[0]) - R + 1, stride):
            for result in out:
                result.append([])
            for x in range(0, len(padded[0][0]) - S + 1, stride):
                patch: list[int] = []
                for channel in padded:
                    for row in channel[y : y + R]:
                        patch += row[x : x + S]
                for result, weights in zip(out, flat):
                    result[-1].append(sum(map(mul, weights, patch)))
        return out
