OUTCOMES = {
    "status": ("cooking", "driving", "delivered"),
    "late": ("yes", "no"),
    "total": ("yes", "no"),
    "refund": (),
    "escalate": (),
    "close": (),
}


class SupportDesk:
    def __init__(self):
        self.start = None
        self.nodes = {}  # name -> (kind, value)
        self.edges = {}  # name -> {outcome: next name}
        self.refunded = {}  # order -> the answer given

    def load(self, nodes: list[list[str]], edges: list[list[str]]) -> str:
        if any(kind not in OUTCOMES for _, kind, _ in nodes):
            return "unknown kind"
        chart = {name: (kind, int(value or 0)) for name, kind, value in nodes}
        out = {name: {} for name in chart}
        incoming = dict.fromkeys(chart, 0)
        for source, outcome, target in edges:
            if source not in chart or target not in chart:
                return "bad edge"
            if outcome not in OUTCOMES[chart[source][0]] or outcome in out[source]:
                return "bad edge"
            out[source][outcome] = target
            incoming[target] += 1
        if any(len(out[name]) < len(OUTCOMES[kind]) for name, (kind, _) in chart.items()):
            return "missing branch"
        free = [name for name, count in incoming.items() if count == 0]
        for name in free:  # grows while we go through it
            for target in out[name].values():
                incoming[target] -= 1
                if incoming[target] == 0:
                    free.append(target)
        if len(free) < len(chart):
            return "cycle"
        self.start, self.nodes, self.edges = nodes[0][0], chart, out
        return "ok"

    def handle(self, order: int, status: str, late: int, total: int) -> list[str]:
        if order in self.refunded:
            return list(self.refunded[order])
        trace, name = [], self.start
        while True:
            trace.append(name)
            kind, value = self.nodes[name]
            if kind == "status":
                outcome = status
            elif kind == "late":
                outcome = "yes" if late >= value else "no"
            elif kind == "total":
                outcome = "yes" if total >= value else "no"
            elif kind == "refund":
                trace.append(f"refund {total * value // 100}")
                self.refunded[order] = tuple(trace)
                return trace
            else:
                trace.append(kind)
                return trace
            name = self.edges[name][outcome]
