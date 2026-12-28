class Solution:
    def hottestPath(self, trace: list[str]) -> list[str]:
        # Node i is one call path, numbered in order of first entry; node 0 is the empty path.
        names, parents, depths, counts, children = [""], [-1], [0], [0], [{}]
        at = 0
        for line in trace:
            if line[0] == "<":
                at = parents[at]
                continue
            name = line[2:]
            node = children[at].get(name)
            if node is None:
                node = children[at][name] = len(names)
                names.append(name)
                parents.append(at)
                depths.append(depths[at] + 1)
                counts.append(0)
                children.append({})
            counts[node] += 1
            at = node
        best = max(range(1, len(names)), key=lambda i: (counts[i], depths[i], -i))
        path = []
        while best > 0:
            path.append(names[best])
            best = parents[best]
        return path[::-1]
