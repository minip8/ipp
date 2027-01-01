**Approaches**
- Expected: one cursor that moves through the text. Read `!key` or `key=`, then a list or a single item, then step over the `&`. Reading an item returns its typed form and leaves the cursor just behind it. A map from key to its place in the result keeps the order. O(length).
- Also fine: first split on `&` outside quotes, then on the first `=`, then split the inside of a list on `,` outside quotes. Three simple passes, but the quote rule is needed twice: write the splitting once, with the separator as a parameter.

**How it is built up in an interview**
1. `key=value` with plain text, and repeated keys.
2. `!key`, integers and booleans.
3. Quoted strings, then lists. This is where splitting on `&` or `,` stops working.

The statement settles the details. It is a good sign if the candidate asks about them first: what does an empty list do, how is a quote written inside quotes, is `007` a number?

**Common wrong turns**
- Splitting on `&` or `,` without looking at quotes.
- Looking for the closing quote with a plain search: `\"` does not close, and in `"a\\"` the last quote does.
- Deciding the type after the quotes are gone: `"7"` and `"true"` are strings.
- Splitting on every `=`: `q=a=b` has the value `a=b`.
- `[]` read as a list with one empty item, or the key dropped. `[,]` does have two empty items.
- Taking `-`, `-0`, `007` or `+5` for integers, or using a conversion function that accepts spaces or overflows on a long number.
- Cutting the rest of the text off as a new string after each parameter: quadratic.

**Hint ladder**
1. Which characters can you not trust as separators, and when?
2. If a function reads one item, what should it tell its caller besides the value?
3. Is a list more than that function called several times?

**Follow-ups**
- Invalid input: report the position of the first character that cannot be right. With one cursor this is where the reader stands when nothing fits.
- Percent-encoding (`%26` for `&`): decode after splitting, never before, or an encoded `&` turns into a separator.
- Write the map back as text. Which strings need quotes? Those that would otherwise read as another type, and those with a special character. Reading the result must give the same values.
- Nested lists: the function for a value calls itself. What does the result look like then?
- What type would hold a value in the candidate's language, instead of a text with a letter in front?
