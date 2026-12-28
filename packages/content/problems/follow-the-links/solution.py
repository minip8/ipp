class Solution:
    def changeDirectory(self, current: str, target: str, links: list[list[str]]) -> str:
        destination = dict(links)
        resolved, active = {}, set()

        def follow(at, path):
            """The directory reached from `at`, as a list of names, or None on a cycle."""
            at = list(at)
            for name in path.split("/"):
                if name in ("", "."):
                    continue
                if name == "..":
                    if at:
                        at.pop()
                    continue
                at.append(name)
                place = "/" + "/".join(at)
                if place not in destination:
                    continue
                if place not in resolved:
                    if place in active:
                        return None
                    active.add(place)
                    end = follow([], destination[place])
                    if end is None:
                        return None
                    active.discard(place)
                    resolved[place] = end
                at = list(resolved[place])
            return at

        start = [] if target.startswith("/") else [n for n in current.split("/") if n]
        end = follow(start, target)
        return "" if end is None else "/" + "/".join(end)
