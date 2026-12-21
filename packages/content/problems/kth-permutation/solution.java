import java.util.*;

class Solution {
    public int[] kthPermutation(int n, long k) {
        long[] fact = new long[n + 1];
        fact[0] = 1;
        for (int i = 1; i <= n; i++) fact[i] = fact[i - 1] * i;
        List<Integer> remaining = new ArrayList<>();
        for (int i = 1; i <= n; i++) remaining.add(i);
        k -= 1;  // 0-based
        int[] out = new int[n];
        for (int i = n; i >= 1; i--) {
            long block = fact[i - 1];
            out[n - i] = remaining.remove((int) (k / block));
            k %= block;
        }
        return out;
    }
}
