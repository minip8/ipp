A perfume workshop keeps its formulas in a shared book. A formula has a name and a list of oils, and the book remembers every version of it.

`ScentBook(people)` opens an empty book. Only the listed people may change it, and any of them may change any formula.

- `add(person, name, oils)` stores a new formula and returns its id. Ids are 1, 2, 3 and so on, and are never used again. This is version 1 of the formula.
- `edit(person, id, name, oils)` gives the formula a new name and new oils as its next version, and returns that version's number. An edit that changes nothing still makes a version.
- `remove(person, id)` deletes the formula with all its versions and returns `true`. Its name becomes free.
- `show(id, version)` returns `[author, name, oil, oil, ...]` for one version, spelled and ordered as it was given. The author is the person who made that version. Version `0` means the latest one. The result is empty if there is no such formula or version.
- `search(oil)` returns the ids of all formulas whose **latest** version contains the oil, those with the fewest oils first, and equal ones by smaller id.
- `restore(person, id, version)` copies the name and oils of an old version into a **new** version, whose author is `person`, and returns the new version's number. Here `version` must be at least 1. Restoring the latest version is allowed.

**Names are unique.** No two formulas in the book may have the same name in their latest versions. Upper and lower case do not matter when names or oils are compared, but they do for people.

A change **fails**, and alters nothing, if the person is not listed, if the formula or version does not exist, or if the name it would give the formula belongs to another formula. A failed `add` uses up no id. Failed calls return `-1`, or `false` for `remove`.

**Example**

```
ScentBook(["Ines", "Tom"])
add("Ines", "Dusk", ["Cedar", "Rose"])      -> 1
add("Tom", "DUSK", ["Lime"])                -> -1     the name is taken
edit("Tom", 1, "Night", ["Cedar"])          -> 2
add("Tom", "dusk", ["Lime", "cedar"])       -> 2      the name is free again
search("CEDAR")                             -> [1, 2]
restore("Ines", 1, 1)                       -> -1     "Dusk" now belongs to formula 2
remove("Ines", 2)                           -> true
restore("Ines", 1, 1)                       -> 3
show(1, 0)                                  -> ["Ines", "Dusk", "Cedar", "Rose"]
show(1, 2)                                  -> ["Tom", "Night", "Cedar"]
```

**Constraints**

- `1 <= people.length <= 100`, all different
- Names and oils have 1 to 30 characters, each an English letter or a space. Compare them exactly as given, apart from case.
- A formula has 1 to 10 oils, all different even when case is ignored.
- `0 <= id, version <= 10^9`
- At most `2000` calls
