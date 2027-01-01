class ReadingQueue:
    def __init__(self, sensors: int):
        self.value = [0] * sensors
        self.waiting = [False] * sensors
        # Sensor numbers in order of arrival. Each is in here at most once, so the ring cannot overflow.
        self.ring = [0] * sensors
        self.head = 0
        self.count = 0

    def push(self, sensor: int, value: int) -> bool:
        self.value[sensor] = value
        if self.waiting[sensor]:
            return False
        self.waiting[sensor] = True
        self.ring[(self.head + self.count) % len(self.ring)] = sensor
        self.count += 1
        return True

    def pop(self) -> list[int]:
        if self.count == 0:
            return []
        sensor = self.ring[self.head]
        self.head = (self.head + 1) % len(self.ring)
        self.count -= 1
        self.waiting[sensor] = False
        return [sensor, self.value[sensor]]

    def size(self) -> int:
        return self.count
