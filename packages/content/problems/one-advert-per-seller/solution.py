from heapq import heapify, heappop, heappush


class Solution:
    def pages(self, sellers: list[int], size: int) -> list[list[int]]:
        following = [-1] * len(sellers)  # the next advert of the same seller
        last = {}
        ready = []  # heap with the best remaining advert of each seller
        for advert, seller in enumerate(sellers):
            if seller in last:
                following[last[seller]] = advert
            else:
                ready.append(advert)
            last[seller] = advert
        heapify(ready)

        result = []
        while ready:
            page = []
            while ready and len(page) < size:
                page.append(heappop(ready))
            for advert in page:
                if following[advert] >= 0:
                    heappush(ready, following[advert])
            # There is room only if every seller is on the page already.
            while ready and len(page) < size:
                advert = heappop(ready)
                page.append(advert)
                if following[advert] >= 0:
                    heappush(ready, following[advert])
            result.append(page)
        return result
