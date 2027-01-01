from bisect import bisect_left, bisect_right


def fields_of(line: str) -> list[str]:
    fields, now, quoted, i = [], [], False, 0
    while i < len(line):
        c = line[i]
        if c == '"':
            if quoted and line[i + 1:i + 2] == '"':
                now.append(c)
                i += 1
            else:
                quoted = not quoted
        elif c == "," and not quoted:
            fields.append("".join(now))
            now = []
        else:
            now.append(c)
        i += 1
    fields.append("".join(now))
    return fields


def is_year(text: str) -> bool:
    return len(text) == 4 and all("0" <= c <= "9" for c in text)


class Films:
    """Films by year, then by place in the text."""

    def __init__(self):
        self.years, self.titles = [], []

    def add(self, year: int, title: str) -> None:
        self.years.append(year)
        self.titles.append(title)

    def between(self, first: int, last: int) -> list[str]:
        return self.titles[bisect_left(self.years, first):bisect_right(self.years, last)]


class FilmShelf:
    def __init__(self, csv: str):
        rows = []
        for line in csv.split("\n")[1:]:
            fields = fields_of(line)
            if len(fields) == 3 and fields[0] and is_year(fields[1]):
                rows.append((int(fields[1]), fields[0], fields[2]))
        rows.sort(key=lambda row: row[0])
        self.all, self.by_genre = Films(), {}
        for year, title, genre in rows:
            self.all.add(year, title)
            self.by_genre.setdefault(genre, Films()).add(year, title)

    def between(self, first: int, last: int) -> list[str]:
        return self.all.between(first, last)

    def betweenInGenre(self, genre: str, first: int, last: int) -> list[str]:
        return self.by_genre[genre].between(first, last) if genre in self.by_genre else []
