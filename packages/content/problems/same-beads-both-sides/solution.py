class Solution:
    def countCuts(self, beads: str) -> int:
        n = len(beads)
        bits = [1 << (ord(c) - ord("a")) for c in beads]

        # right[j]: the letters of beads[j:], the one that comes up first in front.
        right = [None] * n
        order = []
        for j in range(n - 1, -1, -1):
            if bits[j] in order:
                order.remove(bits[j])
            order.insert(0, bits[j])
            right[j] = order[:]

        last = {}  # letter -> latest position before the cut
        following = {}  # letter -> next position after the cut
        ahead = [n] * n  # next position of the same letter
        for j in range(n - 1, -1, -1):
            ahead[j] = following.get(bits[j], n)
            following[bits[j]] = j

        total = 0
        order = []  # the letters before the cut, the latest in front
        for j in range(n - 1):
            bit = bits[j]
            if bit in order:
                order.remove(bit)
            order.insert(0, bit)
            last[bit] = j
            following[bit] = ahead[j]
            after = right[j + 1]
            differ = 0  # letters that are in only one of the two sets
            size = 0
            for a, b in zip(order, after):
                differ ^= a ^ b
                size += 1
                if not differ:
                    start = last[order[size]] if size < len(order) else -1
                    end = following[after[size]] if size < len(after) else n
                    total += (last[a] - start) * (end - following[b])
        return total
