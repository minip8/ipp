# interview++ test harness for "map-now-compute-later". Appended after the candidate's code in
# judged runs. Keeps the candidate's arrays by number and counts calls to the mapped functions.


class DeferredArrayCheck:
    def __init__(self, values):
        self._arrays = [DeferredArray(values)]
        self._calls = 0

    def _fn(self, op, x):
        def fn(v):
            self._calls += 1
            if op == "add":
                return v + x
            if op == "mul":
                return v * x
            return min(v, x) if op == "min" else max(v, x)

        return fn

    def map(self, id, op, x):
        return self.mapMany(id, op, x, 1)

    def mapMany(self, id, op, x, times):
        array = self._arrays[id]
        for _ in range(times):
            array = array.map(self._fn(op, x))
            if not isinstance(array, DeferredArray):
                raise TypeError("map() did not return a DeferredArray")
        self._arrays.append(array)
        return len(self._arrays) - 1

    def find(self, id, value):
        return self._arrays[id].find(value)

    def calls(self):
        return self._calls
