# interview++ test harness for "twin-files". Appended after the candidate's code in judged runs.
# Builds the disk functions over the test's rows and returns the candidate's own answer; breaking
# the reading rules raises.


class TwinFilesCheck:
    def findTwins(self, disk):
        block, budget = 1000, 20000
        folders = {"/": []}
        files = {}  # path -> (text repeated past one block, period, size, changed position)
        for path, text, size, changed in disk:
            cut = path.rfind("/", 0, len(path) - 1) + 1
            folders.setdefault(path[:cut], []).append(path[cut:])
            if path.endswith("/"):
                folders.setdefault(path, [])
            elif not path.endswith("@"):
                period = max(1, len(text))
                files[path] = (text * (block // period + 2), period, int(size), int(changed))
        reads = 0
        broken = None

        def fail(message):
            nonlocal broken
            if broken is None:
                broken = message
            raise RuntimeError(broken)

        def listDir(folder):
            if broken is not None or folder not in folders:
                fail(f"listDir({folder!r}): there is no such directory")
            return list(folders[folder])

        def sizeOf(path):
            if broken is not None or path not in files:
                fail(f"sizeOf({path!r}): there is no such file")
            return files[path][2]

        def readAt(path, offset):
            nonlocal reads
            if broken is not None or path not in files:
                fail(f"readAt({path!r}, {offset}): there is no such file")
            long_text, period, size, changed = files[path]
            if size < 0:
                fail(f"readAt({path!r}, {offset}): the file cannot be opened")
            if not (isinstance(offset, int) and 0 <= offset <= size):
                fail(f"readAt({path!r}, {offset}): the offset is outside 0..{size}")
            reads += 1
            if reads > budget:
                fail(f"readAt() was called more than {budget} times")
            length = min(block, size - offset)
            start = offset % period
            piece = long_text[start : start + length]
            if offset <= changed < offset + length:
                piece = piece[: changed - offset] + "#" + piece[changed - offset + 1 :]
            return piece

        answer = Solution().findTwins(listDir, sizeOf, readAt)
        if broken is not None:  # the candidate caught it
            raise RuntimeError(broken)
        return answer
