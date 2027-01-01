from typing import Callable


class Solution:
    def findTwins(
        self,
        listDir: Callable[[str], list[str]],
        sizeOf: Callable[[str], int],
        readAt: Callable[[str, int], str],
    ) -> list[list[str]]:
        """Returns the groups of files with identical contents.

        listDir(dir)          names in a directory: "name/" is a directory, "name@" a link
        sizeOf(path)          size of a file, or -1 if it cannot be opened
        readAt(path, offset)  up to 1,000 characters of a file, starting at offset
        """
        return []
