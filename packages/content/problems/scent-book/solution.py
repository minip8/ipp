class ScentBook:
    def __init__(self, people: list[str]):
        self.people = set(people)
        self.formulas = {}  # id -> versions, each (author, name, oils)
        self.owner = {}  # lower-cased name -> id of the formula that has it now
        self.last_id = 0

    def _append(self, person, id, name, oils):
        if self.owner.get(name.lower(), id) != id:
            return -1
        versions = self.formulas.setdefault(id, [])
        if versions:
            del self.owner[versions[-1][1].lower()]
        self.owner[name.lower()] = id
        versions.append((person, name, oils))
        return len(versions)

    def add(self, person: str, name: str, oils: list[str]) -> int:
        if person not in self.people or self._append(person, self.last_id + 1, name, oils) == -1:
            return -1
        self.last_id += 1
        return self.last_id

    def edit(self, person: str, id: int, name: str, oils: list[str]) -> int:
        if person not in self.people or id not in self.formulas:
            return -1
        return self._append(person, id, name, oils)

    def remove(self, person: str, id: int) -> bool:
        if person not in self.people or id not in self.formulas:
            return False
        del self.owner[self.formulas.pop(id)[-1][1].lower()]
        return True

    def show(self, id: int, version: int) -> list[str]:
        versions = self.formulas.get(id, [])
        if not versions or version > len(versions):
            return []
        author, name, oils = versions[version - 1]  # version 0 reads index -1, the latest
        return [author, name, *oils]

    def search(self, oil: str) -> list[int]:
        oil = oil.lower()
        found = []
        for id, versions in self.formulas.items():
            oils = versions[-1][2]
            if any(o.lower() == oil for o in oils):
                found.append((len(oils), id))
        return [id for _, id in sorted(found)]

    def restore(self, person: str, id: int, version: int) -> int:
        versions = self.formulas.get(id, [])
        if person not in self.people or not 1 <= version <= len(versions):
            return -1
        _, name, oils = versions[version - 1]
        return self._append(person, id, name, oils)
