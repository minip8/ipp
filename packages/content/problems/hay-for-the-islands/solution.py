class Boat:
    def __init__(self, number, departure, capacity):
        self.number = number
        self.departure = departure
        self.capacity = capacity
        self.loaded = 0

    def free(self):
        return self.capacity - self.loaded

    def load(self, bales):
        if bales > self.free():
            raise ValueError("boat is overloaded")
        self.loaded += bales

    def unload(self, bales):
        self.loaded -= bales


class Timetable:
    """The boats in the order in which they leave."""

    def __init__(self):
        self.boats = []
        self.by_number = {}

    def add(self, boat):
        at = len(self.boats)
        while at > 0 and self.is_before(boat, self.boats[at - 1]):
            at -= 1
        self.boats.insert(at, boat)
        self.by_number[boat.number] = boat

    def is_before(self, a, b):
        return (a.departure, a.number) < (b.departure, b.number)

    def get(self, number):
        return self.by_number[number]

    def between(self, first, last):
        """The boats that leave at one of these times or in between."""
        found = []
        for boat in self.boats:
            if boat.departure < first:
                continue
            if boat.departure > last:
                break
            found.append(boat)
        return found


class Booking:
    """Which boats carry an order, and how many bales each."""

    def __init__(self, order):
        self.order = order
        self.parts = []

    def add(self, boat, bales):
        self.parts.append([boat.number, bales])


class Harbour:
    def __init__(self):
        self.timetable = Timetable()
        self.bookings = {}  # order -> Booking

    def addBoat(self, number: int, departure: int, capacity: int) -> None:
        self.timetable.add(Boat(number, departure, capacity))

    def is_valid(self, ready, latest, bales):
        return bales > 0 and ready <= latest

    def processOrder(self, order: int, ready: int, latest: int, bales: int) -> list[list[int]]:
        """Books the whole order or nothing. Returns [boat, bales] for each boat used."""
        if not self.is_valid(ready, latest, bales):
            return []
        boats = self.timetable.between(ready, latest)
        if sum(boat.free() for boat in boats) < bales:
            return []
        booking = Booking(order)
        for boat in boats:
            part = min(bales, boat.free())
            if part > 0:
                boat.load(part)
                booking.add(boat, part)
                bales -= part
        self.bookings[order] = booking
        return booking.parts

    def cancel(self, order: int) -> bool:
        """Takes the order off its boats. Returns false if it is not booked."""
        booking = self.bookings.pop(order, None)
        if booking is None:
            return False
        for number, bales in booking.parts:
            self.timetable.get(number).unload(bales)
        return True

    def free(self, number: int) -> int:
        """How many more bales the boat can take."""
        return self.timetable.get(number).free()

    def orders(self, number: int) -> list[int]:
        """The orders that are on the boat, with the lowest first."""
        found = []
        for booking in self.bookings.values():
            for boat, _ in booking.parts:
                if boat == number:
                    found.append(booking.order)
        return sorted(found)
