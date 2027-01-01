class Solution:
    def arrange(self, shelves: list[list[int]], front: list[int]) -> list[list[int]]:
        in_front = set()  # of any shelf so far
        result = []
        for shelf, places in zip(shelves, front):
            kept = []
            on_shelf = set()
            for podcast in shelf:
                if podcast in on_shelf:
                    continue
                if len(kept) < places:
                    if podcast in in_front:
                        continue
                    in_front.add(podcast)
                on_shelf.add(podcast)
                kept.append(podcast)
            result.append(kept)
        return result
