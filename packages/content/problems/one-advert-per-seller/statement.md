A site for second-hand furniture shows the result of a search in pages of `size` adverts. The adverts are ranked: advert `0` is the best match, advert `1` the next best, and so on. `sellers[i]` is the number of the seller of advert `i`.

Some sellers have a lot of adverts, and nobody wants a page full of the same seller. So the pages are filled one after the other, each from the adverts that are **not on an earlier page**:

1. Go through these adverts from best to worst. Put an advert on the page if its seller is not on this page yet, and skip it otherwise. Stop when the page has `size` adverts.
2. If the end is reached and the page still has room, fill it up with the **best of the skipped** adverts, again from best to worst, whoever sells them. They go **below** the adverts of step 1.

Pages are made until every advert is on one. Only the last page may have fewer than `size` adverts.

Return the pages in order, each as the list of its adverts from top to bottom.

**Example**

```
sellers = [4, 4, 4, 9, 4, 7, 9]
size    = 3
answer  = [[0, 3, 5], [1, 6, 2], [4]]
```

- Page 1 skips adverts 1, 2 and 4, as seller 4 is on it already.
- Page 2 takes advert 1 of seller 4 and advert 6 of seller 9. No other seller is left, so the best skipped advert, number 2, fills the page. It stands below advert 6.
- Page 3 has what is left.

**Constraints**

- `1 <= sellers.length <= 10^5`
- `1 <= size <= 10^5`
- `1 <= sellers[i] <= 10^9`
