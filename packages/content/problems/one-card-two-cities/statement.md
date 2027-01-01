A bank looks through a list of card payments. Each line of `payments` is `card,minute,amount,city`. The list is in no particular order.

A payment is **suspicious** if at least one of these is true:

- Its amount is **more than** `limit`.
- The same card was used in a **different city** at most `gap` minutes before or after it. Then both payments are suspicious.

Return the indices of all suspicious payments in `payments`, in increasing order.

**Example**

```
payments = ["k7,100,40,lyon",
            "m2,130,900,nice",
            "k7,145,25,paris",
            "k7,210,60,lyon",
            "m2,500,901,nice"]
limit    = 900
gap      = 60
answer   = [0, 2, 4]
```

Card `k7` is used in Lyon at 100 and in Paris at 145, 45 minutes apart, so payments 0 and 2 are suspicious. Payment 3 is 65 minutes after the one in Paris, which is too long, and payment 0 was in the same city. Payment 4 is over the limit; payment 1 is exactly at the limit.

**Constraints**

- `0 <= payments.length <= 5000`
- `0 <= minute <= 10^6`, `0 <= amount <= 10^6`, without leading zeros
- `0 <= limit, gap <= 10^6`
- Cards and cities have 1 to 12 characters: lowercase letters and digits
