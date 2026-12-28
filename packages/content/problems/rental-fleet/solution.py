import heapq


class Solution:
    def assignCars(self, rentals: list[list[int]]) -> list[int]:
        car = [0] * len(rentals)
        out = []  # (dropoff, car)
        idle = []
        fleet = 0
        for i in sorted(range(len(rentals)), key=lambda i: rentals[i][0]):
            pickup, dropoff = rentals[i]
            while out and out[0][0] <= pickup:
                heapq.heappush(idle, heapq.heappop(out)[1])
            if idle:
                car[i] = heapq.heappop(idle)
            else:
                fleet += 1
                car[i] = fleet
            heapq.heappush(out, (dropoff, car[i]))
        return car
