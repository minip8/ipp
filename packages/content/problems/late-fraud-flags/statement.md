A market hall takes card payments for all its stalls. During the day, cards and stalls are flagged as fraudulent. Write the report for the end of the day.

- Each line of `payments` is `id,time,card,stall,cents`.
- Each line of `flags` is `time,kind,name`, where `kind` is `card` or `stall`. From that time on, the named card or stall is not trusted.

A payment is **refused** if its card or its stall was flagged at the time of the payment or earlier. Otherwise it is **accepted**. A flag never changes the result of an earlier payment.

An accepted payment is **lost** if its card or its stall is flagged later in the day.

Return these lines:

1. For each payment, in order of time, `id,ok` or `id,refused`. Payments with the same time stay in the order in which they were given.
2. A last line `lost,total`, with the sum of all lost payments in cents.

Neither list is sorted. The same card or stall can be flagged several times. A card and a stall may have the same name; they have nothing to do with each other.

**Example**

```
payments = ["p1,90,c7,bakery,500",
            "p2,120,c7,florist,2000",
            "p3,100,c4,bakery,750",
            "p4,101,c9,cheese,300"]
flags    = ["110,stall,bakery",
            "100,card,c7"]
answer   = ["p1,ok", "p3,ok", "p4,ok", "p2,refused", "lost,1250"]
```

Card `c7` is flagged at 100, after `p1` and before `p2`. The bakery is flagged at 110, after `p1` and `p3`. So 500 + 750 cents are lost, and `p1` counts once although both its card and its stall were flagged.

**Constraints**

- `0 <= payments.length, flags.length <= 10^4`
- Times and cents are whole numbers between `0` and `10^9`, without leading zeros
- Ids are unique. Ids and names have 1 to 12 characters: lowercase letters and digits
