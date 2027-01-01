The stalls of a market hall take payments by card and phone. The hall collects the money and pays it out on a later day. A stall that needs cash sooner can take an **advance**: a lender pays it now and in return receives part of a later payout.

Each entry of `sales` is a payment, written `stall,method,day,cents`. All payments with the same stall, method and payout day form one **pot**.

Each entry of `advances` is written `id,stall,method,day,amount` and is a claim on that one pot. The amount is either

- a number of cents, such as `4000`, or
- a percentage, such as `25%`, of the **whole pot** as it was before any advance was taken out, rounded down to a whole cent.

Advances are served in the order given. Each one receives its amount, or whatever is still left in the pot if that is less. The stall keeps the rest.

Return the payout list as lines `day,stall,method,payee,cents`. For every pot that has at least one payment, write

1. a line for the stall, with the stall's name as payee, **even if nothing is left** for it, then
2. a line for each advance that received more than 0 cents, with its `id` as payee, in the order given.

Sort the pots by day, then stall, then method, each in alphabetical order. An advance on a pot without payments receives nothing.

**Example**

```
sales    = ["cheese,card,2031-05-04,1250",
            "flowers,phone,2031-05-04,999",
            "cheese,card,2031-05-04,750",
            "cheese,card,2031-05-02,300"]
advances = ["k7,cheese,card,2031-05-04,30%",
            "k2,cheese,card,2031-05-04,1500",
            "k5,flowers,phone,2031-05-04,50%"]
answer   = ["2031-05-02,cheese,card,cheese,300",
            "2031-05-04,cheese,card,cheese,0",
            "2031-05-04,cheese,card,k7,600",
            "2031-05-04,cheese,card,k2,1400",
            "2031-05-04,flowers,phone,flowers,500",
            "2031-05-04,flowers,phone,k5,499"]
```

The cheese pot for 4 May holds 2000 cents. `k7` receives 600, and only 1400 of the 1500 for `k2` are left.

**Constraints**

- `1 <= sales.length <= 10^4`, `0 <= advances.length <= 10^4`
- Stalls and methods are 1 to 10 lowercase letters. Days are written `YYYY-MM-DD`.
- Ids are different from each other: a lowercase letter and then 1 to 5 digits
- A payment is 1 to 10^7 cents, an amount is 1 to 10^9 cents or `1%` to `100%`. Numbers have no leading zeros.
- All lines are well formed.
