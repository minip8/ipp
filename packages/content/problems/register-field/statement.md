A device packs several settings into one **unsigned 32-bit** word. Each setting is a field: a run of neighbouring bits. Bit 0 is the lowest bit, bit 31 the highest.

Write `value` into the field made of bits `start` to `end`, **both included**, and return the new word. Every bit outside the field keeps its old value.

- The lowest bit of `value` goes to bit `start`.
- If `value` has more bits than the field, the extra high bits are dropped. They must not reach the neighbouring fields.
- If `start > end`, the field is empty and the word does not change.

Use masks and shifts, not a loop over the bits. Words are passed as 64-bit integers (`long`) only so that every unsigned 32-bit number fits; in C and C++, think about what each step would do with 32-bit types.

**Examples**

```
word = 255, start = 2, end = 5, value = 9    ->  231

  word      1111 1111
  field       ^^ ^^         bits 5 to 2
  value       10 01
  result    1110 0111
```

```
word = 0, start = 4, end = 6, value = 25     ->  16
```

25 is `11001`. The field has three bits, so only `001` is written, and bit 4 is set.

**Constraints**

- `0 <= word, value <= 2^32 - 1`
- `0 <= start, end <= 31`
