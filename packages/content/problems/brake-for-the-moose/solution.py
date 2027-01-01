class Solution:
    def mustBrake(self, speed: int, distance: int, deceleration: int) -> bool:
        # speed^2 / (2 * deceleration) >= distance, without the division
        return speed * speed >= 2 * deceleration * distance
