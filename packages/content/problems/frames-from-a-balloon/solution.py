class Solution:
    def findMarker(self, data: list[int], marker: int) -> int:
        window = seen = 0
        for byte in data:
            for shift in range(7, -1, -1):
                window = (window << 1 | byte >> shift & 1) & 0xFFFFFFFF
                seen += 1
                if seen >= 32 and window == marker:
                    return seen - 32
        return -1
