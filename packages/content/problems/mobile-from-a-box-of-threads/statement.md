A mobile is a hanging decoration: one piece hangs from the ceiling, and up to **two** other pieces hang from each piece by threads. Every piece has a name of one capital letter.

`threads` lists the threads of a mobile, for example `"K>B K>D B>A"`. Here `K>B` means that piece `B` hangs from piece `K`.

Return a description of the mobile, or the name of an error.

**Description.** A piece with nothing below it is described by its letter. Otherwise the letter is followed by square brackets with the descriptions of the pieces that hang from it, in **alphabetical order** of their letters and with a comma between two of them. There are no spaces. The example gives `K[B[A],D]`.

**Errors.** Several of these can be true at once. Return the **first** one in this list that is:

1. `"bad format"`: the string is not one or more threads with exactly one space between neighbours and nothing else. A thread is a capital letter `A` to `Z`, the character `>` and another capital letter, which may be the same one.
2. `"duplicate"`: the same thread is listed twice.
3. `"too many"`: more than two pieces hang from one piece.
4. `"two tops"`: two or more pieces hang from nothing.
5. `"loop"`: some piece hangs from two different pieces, or hangs from itself, directly or through other pieces.

If none of them is true, the threads form exactly one mobile.

**Examples**

```
"K>B K>D B>A"       -> "K[B[A],D]"
"T>S T>C"           -> "T[C,S]"        alphabetical, not in the order of the input
"A>B B>A"           -> "loop"
"A>C B>C"           -> "two tops"      C hangs from two pieces, but error 4 comes first
"A>B  B>C"          -> "bad format"    two spaces
```

**Constraints**

- `0 <= threads.length <= 1000`
- `threads` contains only printable ASCII characters (codes 32 to 126).
