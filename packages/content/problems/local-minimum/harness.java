// interview++ test harness for "local-minimum". Appended after the candidate's code in judged runs.
// Builds at() over the test's array and returns the candidate's own answer; breaking the reading
// rules throws. Each test has a single local minimum, so the judge can compare answers directly.
class LocalMinimumCheck {
    public int findLocalMinimum(int[] nums) {
        final int n = nums.length;
        int bits = 0;
        while ((1L << bits) < (long) n + 1) bits++;  // ceil(log2(n + 1))
        final int budget = 3 * bits + 3;
        final int[] calls = {0};
        final String[] broken = {null};
        java.util.function.IntUnaryOperator at = i -> {
            calls[0]++;
            if (broken[0] == null) {
                if (i < 0 || i >= n) broken[0] = "at(" + i + ") is outside 0.." + (n - 1);
                else if (calls[0] > budget)
                    broken[0] = "at() was called more than " + budget + " times, the limit for n = " + n;
            }
            if (broken[0] != null) throw new IllegalStateException(broken[0]);
            return nums[i];
        };
        int answer = new Solution().findLocalMinimum(n, at);
        if (broken[0] != null) throw new IllegalStateException(broken[0]);  // the candidate caught it
        return answer;
    }
}
