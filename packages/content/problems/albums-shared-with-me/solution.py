class PhotoAlbums:
    def __init__(self, parent: list[int]):
        self.parent = list(parent)
        self.shared = {}  # person -> albums shared with them, also those inside other shared ones

    def share(self, person: str, album: int) -> None:
        self.shared.setdefault(person, set()).add(album)

    def unshare(self, person: str, album: int) -> None:
        self.shared.get(person, set()).discard(album)

    def move(self, album: int, into: int) -> bool:
        above = into
        while above != -1:
            if above == album:
                return False
            above = self.parent[above]
        self.parent[album] = into
        return True

    def sources(self, person: str) -> list[int]:
        parent = self.parent
        shared = self.shared.get(person, set())
        covered = dict.fromkeys(shared, True)  # is this album, or one above it, shared?
        covered[-1] = False
        answer = []
        for album in sorted(shared):
            above, path = parent[album], []
            while above not in covered:
                path.append(above)
                above = parent[above]
            result = covered[above]
            for passed in path:
                covered[passed] = result
            if not result:
                answer.append(album)
        return answer
