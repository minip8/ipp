class Solution:
    def countRoutes(self, lanes: int, length: int, gates: list[list[int]]) -> int:
        MOD = 1000000007
        gate_at = {}
        for lane, position in gates:
            if gate_at.setdefault(position, lane) != lane:
                return 0
        ways = [1] + [0] * (lanes - 1)
        for position in range(length):
            if position:
                below = [0] + ways[:-1]
                above = ways[1:] + [0]
                ways = [(a + b + c) % MOD for a, b, c in zip(below, ways, above)]
            if position in gate_at:
                lane = gate_at[position]
                kept = ways[lane]
                ways = [0] * lanes
                ways[lane] = kept
        return ways[0]
