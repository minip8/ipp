A desk phone has only number keys, and each key from `2` to `9` also stands for a few letters:

```
2: abc    3: def    4: ghi    5: jkl
6: mno    7: pqrs   8: tuv    9: wxyz
```

To call somebody, you spell their nickname by pressing the key of each letter **once**. Different nicknames can need the same keys.

Build `NicknameFinder(nicknames)` with one method:

- `find(digits)` returns every nickname that is spelled by exactly these keys, in the order in which they appear in `nicknames`. It returns an empty list if there is none.

A nickname that only starts with these keys, or only contains them, does not count. The phone book never changes, and `find` is called many times.

**Example**

```
NicknameFinder(["cow", "amy", "bowie", "box", "kit"])
find("269")     -> ["cow", "amy", "box"]
find("26943")   -> ["bowie"]
find("26")      -> []
```

**Constraints**

- `1 <= nicknames.length <= 10^4`, all different, each of 1 to 15 lower-case letters
- `1 <= digits.length <= 15`, every character from `'2'` to `'9'`
- At most `10^4` calls of `find`
