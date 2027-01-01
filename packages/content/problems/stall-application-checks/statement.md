An online craft market checks the applications of new sellers. Each row is one application with four fields separated by commas:

```
name,website,tagline,about
```

Spaces at the start and end of a field are not part of it. Check the rules below **in this order** and give each row the word of the **first** rule it breaks, or `ok` if it breaks none.

| word | the rule |
|---|---|
| `blank` | No field is empty. |
| `length` | The tagline has from 8 to 40 characters, inner spaces included. |
| `banned` | Neither the tagline nor the about text contains a phrase from `banned`. Upper and lower case are the same, and a phrase counts even inside a longer word. |
| `name` | At least half of the words of the name also appear as words in the website, the tagline or the about text. |

For the `name` rule:

- A **word** is a longest possible run of letters and digits; every other character separates words. `Ann's e-bikes` has the words `ann`, `s`, `e` and `bikes`. Upper and lower case are the same.
- The words `llc`, `inc` and `ltd` in the name are ignored. If no words are left, the rule is kept.
- A word that occurs twice in the name counts twice. The matches may be spread over the three other fields.

Return one word per row, in the order of the rows.

**Example**

```
banned = ["free money"]
rows:
Oak & Ivy Ltd,oak-ivy.example,Hand-carved spoons,Spoons and bowls from one workshop     -> ok
Blue Kiln,bluekiln.example,   ,Stoneware fired in small batches                         -> blank
Wax Lane,waxlane.example,Candles,Get FREE MONEY with each candle from Wax Lane          -> length
```

The third row also has a banned phrase, but its tagline of 7 characters breaks an earlier rule.

**Constraints**

- `1 <= rows.length <= 1000`, `0 <= banned.length <= 20`
- Every row has exactly three commas and at most 300 characters, all printable ASCII. There are no quoted fields.
- Every banned phrase has 1 to 30 printable ASCII characters and does not start or end with a space.
