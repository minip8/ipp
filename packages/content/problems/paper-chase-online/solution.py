from typing import Callable


class Solution:
    TRIES = 4

    def findWord(self, start: str, get: Callable[[str], tuple[int, str]]) -> str:
        level, seen = [start], {start}
        while level:
            words, following = [], []
            for address in level:
                body = self._fetch(address, get)
                if body.startswith("word:"):
                    words.append(body[5:-1])
                elif body.startswith("next:") and body != "next:;":
                    for other in body[5:-1].split(","):
                        if other not in seen:
                            seen.add(other)
                            following.append(other)
            if words:
                return min(words)
            level = following
        return ""

    def _fetch(self, address: str, get) -> str:
        """The whole body of the page, or "" if it has to count as a dead end."""
        for _ in range(self.TRIES):
            status, body = get(address)
            if status == 404:
                break
            if status == 200 and body.startswith(("next:", "word:")) and body.endswith(";"):
                return body
        return ""
