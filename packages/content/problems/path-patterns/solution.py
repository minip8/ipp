class Solution:
    def expandPattern(self, pattern: str) -> list[str]:
        parts = self.read(pattern)
        if parts is None:
            return [pattern]
        paths = [""]
        for options in parts:
            paths = [path + option for path in paths for option in options]
        return paths

    def read(self, pattern: str) -> list[list[str]] | None:
        """The options of each part in order, or None if the pattern is not well formed."""
        parts = []
        start = 0  # of the current text or group
        inside = False
        for i, c in enumerate(pattern):
            if c == "[":
                if inside:
                    return None
                parts.append([pattern[start:i]])
                start, inside = i + 1, True
            elif c == "]":
                if not inside:
                    return None
                options = pattern[start:i].split("|")
                if len(options) < 2:
                    return None
                parts.append(options)
                start, inside = i + 1, False
        if inside:
            return None
        parts.append([pattern[start:]])
        return parts
