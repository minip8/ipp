A sign maker has one wooden tile for each letter from `a` to `z`, 26 tiles in all. A customer sends a list of words, and the sign maker wants to put up some of them at the same time so that as **many tiles as possible** are in use.

Each word must be put up whole. As there is only one tile of each letter, no letter may occur twice, neither inside a word nor in two different words.

Return the indices in `words` of the words to put up, in increasing order. If several choices use the same largest number of tiles, return the one whose list of indices comes first: compare the first indices, then the second ones, and so on, and the list with the smaller index at the first difference wins.

If no word can be put up, return an empty list.

**Example**

```
words  = ["plum", "kiosk", "haze", "stick", "lump"]
answer = [0, 2, 3]
```

`"kiosk"` needs two tiles with `k`, so it can never be put up. `"plum"`, `"haze"` and `"stick"` have no letter in common and use 4 + 4 + 5 = 13 tiles. `"lump"` in place of `"plum"` also gives 13, but `[0, 2, 3]` comes before `[2, 3, 4]`.

**Constraints**

- `1 <= words.length <= 40`, `1 <= words[i].length <= 30`
- The words consist of lowercase letters. The same word can occur more than once.
