A village archive records people, houses and clubs, and the ties between them. A **tie** leads from a source to a target and has a relation, such as `anna teaches ben`. There is at most one tie for each combination of source, relation and target. Entries and ties both have properties, given as a list of texts `"key=value"`.

Some relations have a **reverse**: `anna teaches ben` and `ben taught_by anna` are the same fact. The archive must always show such a tie from both sides, with the same properties, whichever side was used to make, change or remove it.

- `VillageArchive(reverses)` starts empty. Each `[a, b]` in `reverses` says that `a` and `b` are the reverse of each other. `[a, a]` says that `a` is its own reverse, such as `neighbour_of`. Relations that are not listed have no reverse: those ties are seen from the source only.
- `put(name, props)` makes an entry, or replaces **all** properties of the entry with this name and leaves its ties alone. Returns whether the entry is new.
- `describe(name)` returns the properties of an entry, or an empty list if there is none.
- `connect(source, relation, target, props)` makes a tie. If the tie is already there, **all** its properties are replaced. Returns `false` and does nothing if the source or the target has no entry, and `true` otherwise.
- `disconnect(source, relation, target)` removes a tie and returns whether there was one.
- `linked(source, relation, target)` returns whether there is such a tie.
- `outgoing(source, relation)` returns one text for each tie with this source and relation: the name of the target, followed by the properties, all separated by single spaces. The texts are in alphabetical order of the targets. The list is empty if there are none.

Properties are always returned in alphabetical order of their keys. An entry can be tied to itself.

`linked`, `connect` and `disconnect` must not slow down when an entry has many ties.

**Example**

```
VillageArchive([["teaches", "taught_by"], ["neighbour_of", "neighbour_of"]])
put("anna", ["job=baker", "age=61"])                     -> true
put("ben", [])                                           -> true
describe("anna")                                         -> ["age=61", "job=baker"]
connect("anna", "teaches", "ben", ["since=3"])           -> true
outgoing("ben", "taught_by")                             -> ["anna since=3"]
connect("ben", "taught_by", "anna", ["what=bread"])      -> true      the same tie, new properties
outgoing("anna", "teaches")                              -> ["ben what=bread"]
linked("ben", "teaches", "anna")                         -> false
disconnect("anna", "teaches", "ben")                     -> true
linked("ben", "taught_by", "anna")                       -> false
connect("anna", "neighbour_of", "carl", [])              -> false     "carl" has no entry
```

**Constraints**

- `0 <= reverses.length <= 100`, and a relation is in at most one pair.
- Names, keys and values have 1 to 12 characters: lowercase letters, and in values also digits. Relations have 1 to 12 lowercase letters or underscores.
- A list of properties has at most 10 items, all with different keys.
- At most `10^5` calls. All calls of `outgoing` together return at most `10^5` texts.
