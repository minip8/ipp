// interview++ test harness for "local-minimum-2d". Appended after the candidate's code in judged
// runs. Builds at() over the test's grid and returns the candidate's own answer; breaking the
// reading rules throws. Each test has a single local minimum, so the judge can compare directly.
class GridMinimumCheck {
    public int[] findLocalMinimum(int[][] grid) {
        final int rows = grid.length, cols = grid[0].length;
        final int m = Math.max(rows, cols);
        int bits = 0;
        while ((1L << bits) < (long) m + 1) bits++;  // ceil(log2(m + 1))
        final int budget = (m + 2) * (bits + 1);
        final String size = rows + " x " + cols + " grid";
        final int[] calls = {0};
        final String[] broken = {null};
        java.util.function.IntBinaryOperator at = (r, c) -> {
            calls[0]++;
            if (broken[0] == null) {
                if (r < 0 || r >= rows || c < 0 || c >= cols)
                    broken[0] = "at(" + r + ", " + c + ") is outside the " + size;
                else if (calls[0] > budget)
                    broken[0] = "at() was called more than " + budget + " times, the limit for a " + size;
            }
            if (broken[0] != null) throw new IllegalStateException(broken[0]);
            return grid[r][c];
        };
        int[] answer = new Solution().findLocalMinimum(rows, cols, at);
        if (broken[0] != null) throw new IllegalStateException(broken[0]);  // the candidate caught it
        return answer;
    }
}
