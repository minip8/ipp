**Approaches**
- Expected: parse to a 64-bit integer, take `n % 16` and `n / 16` until `n` is 0, map each digit, and reverse at the end. Return `"-"` at the first digit from 2 to 9.
- Library conversion (`hex`, `format(n, "X")`, `stringstream << hex`) and then a replace is fine. Ask for the loop by hand afterwards.

**Common wrong turns**
- Parsing to 32 bits (`stoi`): the serial needs up to 60 bits.
- Replacing 0 and 1 in the decimal text instead of the hexadecimal one.
- Digits come out lowest first; forgetting to reverse.
- Leaving the `0x` of Python's `hex`, whose 0 then turns into an `O`, or lower-case letters.
- Going through floating point (`log`, `pow`), which is not exact above 2^53.

**Hint ladder**
1. How do you get the last hexadecimal digit of a number?
2. Which of the sixteen digits may appear?
3. How large can the number be, and which type holds it?

**Follow-ups**
- The serial has 1000 digits. (Divide the decimal text by 16 repeatedly, or build it up digit by digit in base 16.)
- How many serials up to `N` hide a word? (Eight of the sixteen digits are allowed: count digit by digit.)
- Given a word, find its serial. Which words have none?
- Return the next serial after this one that hides a word.
