Some serial numbers hide a word. To look for it, write the number in hexadecimal with the digits `0`-`9` and `A`-`F`, then read every `0` as the letter `O` and every `1` as the letter `I`.

If the result has only letters, it is the hidden word. If any other digit is left, there is no word.

Given `serial`, a positive whole number in decimal, return its hidden word in upper case, or `"-"` if it has none.

**Example**

```
serial = "721117"
answer = "BOODD"
```

721117 is `B00DD` in hexadecimal.

**Constraints**

- `1 <= serial <= 10^18`, given as a string of decimal digits without leading zeros
