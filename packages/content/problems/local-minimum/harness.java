// interview++ test harness for "local-minimum". Appended after the candidate's code in judged runs.
// Builds at() over the test's array, counts the candidate's probes and checks the answer.
class LocalMinimumCheck {
    public String check(int[] nums) {
        final int n = nums.length;
        int bits = 0;
        while ((1L << bits) < (long) n + 1) bits++;  // ceil(log2(n + 1))
        final long budget = 3L * bits + 3;
        final long[] probes = {0};
        final Integer[] outside = {null};
        java.util.function.IntUnaryOperator at = i -> {
            probes[0]++;
            if (i < 0 || i >= n) {
                if (outside[0] == null) outside[0] = i;
                return 0;
            }
            return nums[i];
        };
        int i = new Solution().findLocalMinimum(n, at);
        if (outside[0] != null) return "read at(" + outside[0] + "), outside 0.." + (n - 1);
        if (probes[0] > budget)
            return "used " + probes[0] + " probes; at most " + budget + " are allowed for n = " + n;
        if (i < 0 || i >= n) return "returned " + i + ", outside 0.." + (n - 1);
        if ((i > 0 && nums[i] > nums[i - 1]) || (i < n - 1 && nums[i] > nums[i + 1]))
            return "index " + i + " is not a local minimum";
        return "ok";
    }
}
