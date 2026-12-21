import java.util.*;

class Solution {
    public int backlogSize(int[][] orders) {
        PriorityQueue<long[]> buys = new PriorityQueue<>((a, b) -> Long.compare(b[0], a[0]));   // {price, amount}
        PriorityQueue<long[]> sells = new PriorityQueue<>((a, b) -> Long.compare(a[0], b[0]));
        for (int[] o : orders) {
            long price = o[0], amount = o[1];
            boolean buy = o[2] == 0;
            PriorityQueue<long[]> opposite = buy ? sells : buys;
            while (amount > 0 && !opposite.isEmpty() && (buy ? opposite.peek()[0] <= price : opposite.peek()[0] >= price)) {
                long[] best = opposite.peek();
                long traded = Math.min(amount, best[1]);
                amount -= traded;
                best[1] -= traded;
                if (best[1] == 0) opposite.poll();
            }
            if (amount > 0) (buy ? buys : sells).add(new long[] {price, amount});
        }
        long total = 0;
        for (long[] b : buys) total += b[1];
        for (long[] s : sells) total += s[1];
        return (int) (total % 1_000_000_007L);
    }
}
