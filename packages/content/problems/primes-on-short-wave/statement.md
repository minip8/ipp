A radio station reads out a secret message, which is a list of numbers. It reads one digit after the other and makes no pause between two numbers, so a listener only has the string `digits`.

The listener knows two things about the message:

- Every number is a prime below `1,000,000`.
- No number is read with a leading zero.

Return how many messages could have been sent, that is, the number of ways to cut all of `digits` into such numbers. Since this can be huge, return it modulo `1,000,000,007`. If no message fits, return `0`.

**Example**

```
digits = "1373"
answer = 4
```

The messages are `13, 7, 3`, `13, 73`, `137, 3` and `1373`. No message starts with the number 1, because 1 is not a prime.

**Constraints**

- `1 <= digits.length <= 5 * 10^4`
- `digits` consists of the characters `0` to `9`.
