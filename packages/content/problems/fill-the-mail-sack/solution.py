class Solution:
    def mostParcels(self, limit: int, packed: list[int], parcels: list[int]) -> int:
        room = limit - sum(packed)
        added = 0
        for weight in sorted(parcels):
            if weight > room:
                break
            room -= weight
            added += 1
        return added
