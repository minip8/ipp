class Solution:
    def firstLinked(self, n: int, log: list[list[int]]) -> int:
        links = set()  # links that are up
        parent, parts = list(range(n)), n
        stale = False  # a link in use went down since the unions were made

        def find(x: int) -> int:
            while parent[x] != x:
                parent[x] = parent[parent[x]]
                x = parent[x]
            return x

        for time, up, a, b in sorted(log):
            link = (min(a, b), max(a, b))
            if not up:
                if link in links:
                    links.remove(link)
                    stale = True
                continue
            if link in links:
                continue
            links.add(link)
            if len(links) < n - 1:
                stale = True
                continue
            todo = [link]
            if stale:
                parent, parts, todo, stale = list(range(n)), n, links, False
            for x, y in todo:
                x, y = find(x), find(y)
                if x != y:
                    parent[x] = y
                    parts -= 1
            if parts == 1:
                return time
        return -1
