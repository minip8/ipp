**Approaches**
- Expected: recursive descent with one cursor. One function per part of the grammar (value, string, number, whitespace), each starting at the cursor and leaving it just behind what it read. A shared list of steps is pushed and popped around each child. O(text + result).
- Also fine: an explicit stack of open objects and arrays instead of recursion.

**Why the error position comes for free**
The grammar can be read from left to right with one character of lookahead. If each function reports the cursor as soon as the next character fits nothing, that is the position asked for. It goes wrong only if a piece is checked as a whole: for `trie`, comparing four characters at once reports 0 instead of 2.

**How it is built up in an interview**
1. Numbers, literals and strings without escapes.
2. Arrays and objects, with the steps.
3. Escapes, then errors.

**Common wrong turns**
- Cutting the rest of the text off as a new string at every step: quadratic. Move an index, or a `string_view` in C++.
- Splitting on commas or looking for the closing bracket first: both break on brackets and commas inside strings.
- Accepting `[1,]` or `{"a":1,}`: after a comma an item must follow. Check for an empty object or array once, right after it opens.
- Accepting `01`, `1.`, `.5`, `+1` or `1e`.
- Not checking that only whitespace follows the value.
- Reading past the end on an unfinished string or number.
- Returning the entries found before the error.
- Copying the steps before the key of this child has been pushed, or not popping them afterwards.

**Hint ladder**
1. By looking at one character, can you tell what kind of value starts here?
2. What should be true of the cursor when the function for a value returns?
3. How does a value deep inside know the keys above it?

**Follow-ups**
- Fetch one path without building anything: descend only into the matching child and skip the others. Skipping still has to understand strings, because brackets may be inside them.
- `\uXXXX`: four hex digits, written out as UTF-8. Characters above U+FFFF come as two escapes, a surrogate pair, that must be joined first.
- Input arrives in pieces: keep the state (stack, and the place inside a token) between calls. A number at the top level is complete only at whitespace or at the end of the input.
- Nesting of a million: recursion overflows the call stack, so keep the stack yourself or set a limit.
- In C++, which type holds a value? For example a `std::variant` over null, bool, number, string, vector and map. Ask why numbers are kept as text here: a `double` cannot hold every 64-bit integer.
