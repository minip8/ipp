class DailyHighs:
    def __init__(self):
        # greenhouse -> [date, highest temperature, highest power], in the order in which the days began
        self.open = {}

    def feed(self, line: str) -> list[str]:
        name, date, *fields = line.split(",")
        done = []
        day = self.open.get(name)
        if day is not None and day[0] != date:
            done.append(self.show(name, self.open.pop(name)))
            day = None
        if day is None:
            day = self.open[name] = [date, None, None]
        for i, field in enumerate(fields, 1):
            if field and (day[i] is None or int(field) > day[i]):
                day[i] = int(field)
        return done

    def end(self) -> list[str]:
        done = [self.show(name, day) for name, day in self.open.items()]
        self.open.clear()
        return done

    def show(self, name: str, day: list) -> str:
        return ",".join([name, day[0], *("" if high is None else str(high) for high in day[1:])])
