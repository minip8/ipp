**What this is testing**
Two habits of careful C++: no byte is read before it is known to be there, and one template that chooses by the properties of a type instead of by a list of types.

**Part 1**
- Keep a position and compare with **what is left**: `length > left - 5`, after `left >= 5` is known. `position + 5 + length > size` can wrap around if it is done in 32 bits.
- Put the length together from four bytes with shifts, or `memcpy` it into a `uint32_t` (then the byte order of the machine matters). `*(const uint32_t*)p` is undefined: wrong alignment and strict aliasing. It usually works on x86, and the tests do not show it, so look for it.
- A byte has to be unsigned before it is shifted.

**Part 2**
- Expected: one function with `if constexpr`. The order matters: `bool` and `char` before the other integers, `std::string` before containers, maps before containers.
- Overloads with concepts are as good. The trap: a call inside a template finds functions declared **later** only through the namespaces of the argument types. For `std::vector<std::map<...>>` that is `std`, so your own later overload is not found. Declare all overloads first.
- Without concepts: `std::void_t` and a trait class.

**Common wrong turns**
- Reading the header before testing for five bytes.
- Storing the length in an `int`: lengths from `2^31` become negative and pass the test for 1000.
- Testing for a missing payload before testing for a length over 1000.
- `std::string` printed as a list of characters.
- Recognising a map by `key_type` only: `std::set` has that too.
- Using `size()` or `empty()`, or `back()` to find the last item. Not every container has them.
- `unsigned char` sent to a stream: it prints a character, not a number.

**Hint ladder**
1. Which bytes may you read when only three are left?
2. A length of `0xFFFFFFFF` arrives. Go through your comparisons with it.
3. What does a map have that a set does not?
4. How can one template do different things for a number and for a vector, if the code for the vector does not even compile for a number?

**Follow-ups**
- Return the payloads as `std::span` or `std::string_view` instead of copies. What must the caller then promise?
- The bytes come in pieces from a socket. How does the parser go on after `Truncated`?
- Render optionals, tuples of any length, pointers, and types with their own `operator<<`.
- Quotes inside a string are not escaped here. When does that matter?
- How can one write into an existing buffer, without a new string for each item?
