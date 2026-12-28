class Solution:
    def squash(self, first: list[list[int]], second: list[list[int]]) -> list[list[int]]:
        out = []
        d = 0  # pairs of second written so far, each pushing first one further
        for index, value in first:
            while d < len(second) and second[d][0] <= index + d:
                out.append(second[d])
                d += 1
            out.append([index + d, value])
        return out + second[d:]
