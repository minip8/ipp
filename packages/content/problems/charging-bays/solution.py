class ChargingHall:
    HOT, COOL, AHEAD = 90, 40, 10

    def __init__(self, bays: int, air: int, loss: int, fan: int):
        self.bays, self.air, self.loss, self.fan = bays, air, loss, fan
        self.now = 0
        self.temp = [0] * bays
        self.power = [0] * bays
        self.cooling = [0] * bays
        self.status = [0] * bays  # 0 on, 1 on with a fan, 2 off
        self.waiting = {}  # bay -> requested power

    def setPower(self, bay: int, power: int) -> None:
        self.waiting[bay] = power

    def temperature(self, bay: int) -> int:
        return self.temp[bay]

    def tick(self, time: int) -> list[list[int]]:
        before = self.status[:]
        self._settle(time)
        self._switch_off()
        self._take_requests()
        self._give_out_fans()
        return [[b, self.status[b]] for b in range(self.bays) if self.status[b] != before[b]]

    def _settle(self, time):
        seconds, self.now = time - self.now, time
        self.temp = [max(0, t + seconds * (p - c)) for t, p, c in zip(self.temp, self.power, self.cooling)]

    def _switch_off(self):
        for b, t in enumerate(self.temp):
            if t >= self.HOT:
                self.status[b] = 2
                self.power[b] = 0

    def _take_requests(self):
        for b in list(self.waiting):
            if self.status[b] != 2 or self.temp[b] < self.COOL:
                self.power[b] = self.waiting.pop(b)
                self.status[b] = 0

    def _give_out_fans(self):
        self.status = [2 if s == 2 else 0 for s in self.status]
        without = list(range(self.bays))
        while True:
            air = max(0, self.air - self.loss * (self.bays - len(without)))
            total = sum(self.temp[b] for b in without) or 1
            rest = []
            for b in without:
                t = self.temp[b]
                share = air * t // total
                if self.status[b] == 0 and t + self.AHEAD * (self.power[b] - share) >= self.HOT:
                    self.status[b] = 1
                    self.cooling[b] = self.fan
                else:
                    self.cooling[b] = share
                    rest.append(b)
            if len(rest) == len(without):
                return
            without = rest
