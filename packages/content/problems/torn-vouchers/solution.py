class Solution:
    def countPairs(self, pieces: list[str], code: str) -> int:
        size = len(code)
        starts = [0] * (size + 1)  # pieces of each length that the code starts with
        ends = [0] * (size + 1)
        itself = 0
        for piece in pieces:
            k = len(piece)
            first = code.startswith(piece)
            last = code.endswith(piece)
            if first:
                starts[k] += 1
            if last:
                ends[k] += 1
            if first and last and 2 * k == size:
                itself += 1
        return sum(starts[k] * ends[size - k] for k in range(1, size)) - itself
