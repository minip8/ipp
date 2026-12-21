import java.util.*;

class Solution {
    private static long rev(long x) {
        long r = 0;
        for (; x > 0; x /= 10) r = r * 10 + x % 10;
        return r;
    }

    public int countBalancedPairs(int[] nums) {
        final long MOD = 1_000_000_007L;
        Map<Long, Long> seen = new HashMap<>();
        long pairs = 0;
        for (int x : nums) {
            long key = x - rev(x);
            long c = seen.getOrDefault(key, 0L);
            pairs = (pairs + c) % MOD;
            seen.put(key, c + 1);
        }
        return (int) pairs;
    }
}
