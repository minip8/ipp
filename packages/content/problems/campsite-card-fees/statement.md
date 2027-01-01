A booking site takes payments for campsites and charges each camp a fee. Work out what every camp owes, in home cents.

The three tables are CSV texts. Lines are separated by `\n`, the first line is always the header shown here, and no field contains a comma, a quote or a space.

**`payments`**: `camp,event,amount,currency,country,method`. The `amount` is in cents of its currency. The fee depends on the `event`:

| event | fee |
|---|---|
| `stay` | a percentage of the amount plus a fixed charge, see below |
| `lost` | `lostFee` home cents: the guest disputed the payment and won |
| `won` | nothing: the guest disputed the payment and the camp won |
| `refund` | nothing |

**`rates`**: `country,method,points,fixed`. The fee of a `stay` is `points` hundredths of a percent of the amount, plus `fixed` home cents. A `*` stands for any country or any method. Use the first of these rows that exists:

1. the payment's country and its method
2. the payment's country and `*`
3. `*` and the payment's method
4. `*` and `*`, which is always there

**`currencies`**: `currency,rate`. One cent of the currency is worth `rate / 10000` home cents.

The fee of each `stay` is **rounded once**, at its very end, to a whole cent, with half a cent going up. The converted amount is not rounded before that.

Return one string `"camp,fee"` for every camp in `payments`, sorted by camp name, including camps that owe 0.

**Example**

```
payments                                    rates                         currencies
camp,event,amount,currency,country,method   country,method,points,fixed   currency,rate
pinewood,stay,12000,eur,fr,card             *,*,300,30                    eur,10000
pinewood,refund,12000,eur,fr,card           *,card,150,25                 gbp,11730
lakeside,stay,5050,gbp,uk,card              uk,*,250,20
lakeside,lost,5050,gbp,uk,card
dunes,won,8000,eur,de,transfer

lostFee = 1500
answer  = ["dunes,0", "lakeside,1668", "pinewood,205"]
```

- `pinewood`: there is no row for `fr`, so `*,card` applies: 1.5% of 12000 is 180, plus 25.
- `lakeside`: `uk,*` comes before `*,card`. The amount is 5050 * 1.173 = 5923.65 home cents, 2.5% of it is 148.09125, and with the 20 the fee is 168. The lost dispute adds 1500.

**Constraints**

- `payments` has at most `10^4` lines after the header, and may have none. `rates` has at most `1000`, `currencies` at most `100`.
- `0 <= amount <= 10^7`, `0 <= points <= 1000`, `1 <= rate <= 10^6`
- `0 <= fixed <= 1000`, `0 <= lostFee <= 10^4`
- Names have 1 to 12 lowercase letters. Every currency in `payments` is in `currencies`, and no pair of country and method and no currency is listed twice.
