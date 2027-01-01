class Solution:
    def mirrorTunes(self, strip: str) -> list[str]:
        n = len(strip)
        found = set()
        for centre in range(2 * n - 1):
            left = centre // 2
            right = left + centre % 2
            while left >= 0 and right < n and strip[left] == strip[right]:
                found.add(strip[left:right + 1])
                left -= 1
                right += 1
        return sorted(found, key=lambda tune: (len(tune), tune))
