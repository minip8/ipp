A program receives messages as raw bytes and writes what it knows into a log. Write its two tools. They do not depend on each other.

**Part 1: the parser**

```cpp
Parsed parseRecords(const unsigned char* data, std::size_t size);
```

The buffer holds records, one directly after the other. A record is:

| bytes | meaning |
|---|---|
| 1 | its kind, 0 to 255 |
| 4 | the length of the payload, an unsigned 32-bit number, **lowest byte first** |
| length | the payload, any bytes |

Read records until the buffer is used up or something is wrong. For each record look at these in order:

1. Fewer than 5 bytes are left: stop with `Status::Truncated`.
2. The length is more than `1000`: stop with `Status::TooLong`, whether or not the payload is there.
3. Fewer bytes than the length are left for the payload: stop with `Status::Truncated`.

If all bytes are used up exactly, also if `size` is 0, the status is `Status::Ok`. `Parsed` holds the status, the number of bytes `used` by complete records, and these records in order. Records before a faulty one are kept.

Never read a byte outside `data[0 .. size - 1]`. In the tests, reading behind the end stops the program.

**Part 2: the printer**

```cpp
template <class T>
std::string render(const T& value);
```

It turns a value into text:

| type | text |
|---|---|
| `bool` | `true` or `false` |
| `char` | the character in single quotes: `'x'` |
| any other integer type, also `unsigned char` | the decimal number |
| `std::string` | the text in double quotes, unchanged: `"abc"` |
| `std::pair` | `(first, second)` |
| a map: any type with the member types `key_type` and `mapped_type`; its items are pairs | `{key: value, key: value}` |
| any other type with `begin()` and `end()` | `[item, item, item]` |

Items, keys, values and both halves of a pair are rendered by the same rules, to any depth. They come in the order of iteration. Empty containers give `{}` and `[]`. Maps and containers need not be from the standard library, and may have nothing but what the table says.

**How the tests call it**

| Operation | What it does |
|---|---|
| `parse(hex)` | parses the bytes written in `hex`, two digits for each. Returns the status and `used`, then the kind and the payload of each record, in hex again |
| `single(number, text)` | renders an `int`, and a `std::string` |
| `numbers(values)` | renders a `std::vector<int>` |
| `flags(values)` | a `std::vector<bool>` that tells for each value whether it is different from 0 |
| `letters(text)` | a `std::list<char>` |
| `words(words)` | a `std::set<std::string>` |
| `grid(rows)` | a `std::vector<std::deque<long long>>` |
| `window(values)` | a class with only `begin()` and `end()`, over `unsigned char` |
| `positions(words)` | a `std::map<std::string, std::vector<std::size_t>>`: where each word occurs |
| `pairs(numbers, names)` | a `std::vector<std::pair<int, std::string>>` |
| `ledger(names, amounts)` | a map class with only `key_type`, `mapped_type`, `begin()` and `end()`, from `std::string` to `std::pair<int, bool>`: the amount, and whether it is at least 0 |

**Example**

```
parse("0703000000616263" "0900000000" "01")  ->  ["Truncated 13", "7 616263", "9 "]
positions(["tea", "milk", "tea"])            ->  {"milk": [1], "tea": [0, 2]}
```

**Constraints**

- buffers of at most 20,000 bytes, lists of at most 2000 items
