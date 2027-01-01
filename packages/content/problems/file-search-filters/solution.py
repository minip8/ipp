class LargerThan:
    def __init__(self, size):
        self.size = size

    def matches(self, name, size):
        return size > self.size


class Extension:
    def __init__(self, ext):
        self.ext = ext

    def matches(self, name, size):
        dot = name.rfind(".")
        return dot > 0 and name[dot + 1:] == self.ext


class AllOf:
    def __init__(self, parts):
        self.parts = parts

    def matches(self, name, size):
        return all(p.matches(name, size) for p in self.parts)


class AnyOf:
    def __init__(self, parts):
        self.parts = parts

    def matches(self, name, size):
        return any(p.matches(name, size) for p in self.parts)


class Not:
    def __init__(self, part):
        self.part = part

    def matches(self, name, size):
        return not self.part.matches(name, size)


class Folder:
    def __init__(self):
        self.folders = {}  # name -> Folder
        self.files = []  # (name, size, path)


class FileSearch:
    def __init__(self, paths: list[str], sizes: list[int]):
        self.root = Folder()
        self.filters = []
        for path, size in zip(paths, sizes):
            *folders, name = path[1:].split("/")
            at = self.root
            for f in folders:
                at = at.folders.setdefault(f, Folder())
            at.files.append((name, size, path))

    def _add(self, new):
        self.filters.append(new)
        return len(self.filters) - 1

    def largerThan(self, bytes: int) -> int:
        return self._add(LargerThan(bytes))

    def extension(self, ext: str) -> int:
        return self._add(Extension(ext))

    def allOf(self, filters: list[int]) -> int:
        return self._add(AllOf([self.filters[i] for i in filters]))

    def anyOf(self, filters: list[int]) -> int:
        return self._add(AnyOf([self.filters[i] for i in filters]))

    def negate(self, filter: int) -> int:
        return self._add(Not(self.filters[filter]))

    def find(self, folder: str, filter: int) -> list[str]:
        at = self.root
        for name in folder[1:].split("/") if folder != "/" else []:
            at = at.folders.get(name)
            if at is None:
                return []
        wanted, found, todo = self.filters[filter], [], [at]
        while todo:
            at = todo.pop()
            found += [path for name, size, path in at.files if wanted.matches(name, size)]
            todo += at.folders.values()
        return sorted(found)
