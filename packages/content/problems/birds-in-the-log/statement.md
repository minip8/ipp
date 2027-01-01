Volunteers at a nature reserve write down what they see in plain sentences. The office wants the ringing codes of the birds they mention. `codes[i]` is the code of the bird called `names[i]`. A bird can have several names with the same code.

Read the log as a list of words. A **word** is a longest possible run of letters; everything else (spaces, digits, punctuation) only separates words. Upper and lower case do not matter, in the names or in the log.

Go through the words from left to right:

- If one or more names start at the current word, meaning that all words of the name follow each other in the log from here, take the name with the **most words**. Its bird is seen. Continue after the last word of that name, so no word is used twice.
- If no name starts here, move on by one word.

Return the codes of the birds seen, in the order in which they are first seen. Each code appears once. If there are none, return an empty list.

**Example**

```
names = ["owl", "barn owl", "peewit", "lapwing", "swallow"]
codes = ["OWL", "BARN", "LAPW", "LAPW", "SWAL"]
log   = "Two lapwings, then a Barn Owl over the barn. One peewit; the owl came back."
answer = ["BARN", "LAPW", "OWL"]
```

`lapwings` is a different word from `lapwing`. The words `Barn Owl` are the barn owl only; the plain owl is seen at the end.

**Constraints**

- `1 <= names.length = codes.length <= 10^4`
- A name has 1 to 8 words of lowercase or uppercase letters with one space between them, and at most 60 characters. No two names are equal when case is ignored.
- A code has 1 to 6 uppercase letters or digits.
- `0 <= log.length <= 10^5`; the log contains only printable ASCII characters and spaces.
