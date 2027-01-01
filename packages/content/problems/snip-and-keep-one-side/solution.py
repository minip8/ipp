class Solution:
    def bestWord(self, strip: str) -> str:
        if not strip:
            return ""
        latest = max(strip)
        # All copies can be cut, from both ends inwards, and any gap between them can be the last piece.
        # No gap contains the latest letter, so at most 26 calls are nested.
        gaps = strip.split(latest)
        return latest * (len(gaps) - 1) + max(self.bestWord(gap) for gap in set(gaps))
