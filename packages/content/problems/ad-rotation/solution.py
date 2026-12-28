import heapq


class AdRotation:
    def __init__(self):
        self.ads = []  # (-score, id)
        self.resting = None  # the ad shown by the previous call

    def add(self, adId: int, score: int) -> None:
        heapq.heappush(self.ads, (-score, adId))

    def next(self) -> int:
        shown = None
        if self.ads:
            neg, ad = heapq.heappop(self.ads)
            shown = (neg + 1, ad)
        if self.resting:
            heapq.heappush(self.ads, self.resting)
        self.resting = shown
        return shown[1] if shown else -1
