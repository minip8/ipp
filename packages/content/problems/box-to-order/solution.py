class Solution:
    def matchBoxes(self, boxes: list[list[str]], orders: list[list[str]], slack: int) -> list[str]:
        # code -> (day, count); dicts keep the listed order, and min() returns the first minimum
        open_orders = {code: (int(day), int(count)) for code, day, count in orders}

        def by_note(count, note):
            return next((word for word in note.split() if word in open_orders), None)

        def by_exact_count(count, note):
            same = [code for code, (_, ordered) in open_orders.items() if ordered == count]
            return min(same, key=lambda code: open_orders[code][0], default=None)

        def by_close_count(count, note):
            near = [(day, abs(count - ordered), code) for code, (day, ordered) in open_orders.items()
                    if abs(count - ordered) <= slack]
            return min(near, key=lambda n: n[:2], default=(0, 0, None))[2]

        rules = [("note", by_note), ("exact", by_exact_count), ("close", by_close_count)]
        result = []
        for label, count_text, note in boxes:
            count = int(count_text)
            for name, rule in rules:
                code = rule(count, note)
                if code is not None:
                    _, ordered = open_orders.pop(code)
                    result.append(f"{label} {code} {name} {count - ordered}")
                    break
            else:
                result.append(f"{label} none")
        return result
