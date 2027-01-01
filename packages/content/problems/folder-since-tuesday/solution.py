class Solution:
    def changes(self, before: list[list[str]], after: list[list[str]]) -> list[str]:
        old, new = dict(before), dict(after)
        lines = []
        for path in sorted(old.keys() | new.keys()):
            if path not in old:
                lines.append(f"+ {path}")
            elif path not in new:
                lines.append(f"- {path}")
            elif old[path] != new[path]:
                lines.append(f"~ {path}")
        return lines
