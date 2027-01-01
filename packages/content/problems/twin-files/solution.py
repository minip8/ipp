from typing import Callable


class Solution:
    def findTwins(
        self,
        listDir: Callable[[str], list[str]],
        sizeOf: Callable[[str], int],
        readAt: Callable[[str, int], str],
    ) -> list[list[str]]:
        by_size: dict[int, list[str]] = {}
        dirs = ["/"]
        while dirs:
            folder = dirs.pop()
            for name in listDir(folder):
                path = folder + name
                if name.endswith("/"):
                    dirs.append(path)
                elif not name.endswith("@"):
                    size = sizeOf(path)
                    if size >= 0:
                        by_size.setdefault(size, []).append(path)

        twins = []
        # Files in one entry have the same size and the same first `offset` characters.
        todo = [(size, 0, paths) for size, paths in by_size.items()]
        while todo:
            size, offset, paths = todo.pop()
            if len(paths) < 2:
                continue
            if offset >= size:
                twins.append(sorted(paths))
                continue
            by_block: dict[str, list[str]] = {}
            for path in paths:
                by_block.setdefault(readAt(path, offset), []).append(path)
            todo += [(size, offset + 1000, same) for same in by_block.values()]
        return sorted(twins)
