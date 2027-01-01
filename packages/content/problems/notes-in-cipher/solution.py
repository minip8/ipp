class Solution:
    def readNotes(self, key: str, page: str) -> list[str]:
        plain = "abcdefghijklmnopqrstuvwxyz"
        original = {ord(c): p for c, p in zip(key + key.upper(), plain + plain.upper())}
        notes = []
        open_notes = [-1]
        text = []  # the letters of the newest note, still as written

        def finish():
            if notes and text:
                notes[-1] += "".join(text).translate(original)
                text.clear()

        for c in page:
            if c == "[":
                finish()
                notes.append(f"{open_notes[-1]}:")
                open_notes.append(len(notes) - 1)
            elif c == "]":
                finish()
                open_notes.pop()
            else:
                text.append(c)
        return notes
