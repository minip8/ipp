// interview++ test harness for "local-minimum-2d". Appended after the candidate's code in judged
// runs. Builds at() over the test's grid, counts the candidate's probes and checks the answer.
class GridMinimumCheck {
    public String check(int[][] grid) {
        final int rows = grid.length, cols = grid[0].length;
        final long m = Math.max(rows, cols);
        int bits = 0;
        while ((1L << bits) < m + 1) bits++;  // ceil(log2(m + 1))
        final long budget = (m + 2) * (bits + 1);
        final long[] probes = {0};
        final String[] outside = {null};
        java.util.function.IntBinaryOperator at = (r, c) -> {
            probes[0]++;
            if (r < 0 || r >= rows || c < 0 || c >= cols) {
                if (outside[0] == null) outside[0] = r + ", " + c;
                return 0;
            }
            return grid[r][c];
        };
        int[] p = new Solution().findLocalMinimum(rows, cols, at);
        String size = rows + " x " + cols;
        if (outside[0] != null) return "read at(" + outside[0] + "), outside the " + size + " grid";
        if (probes[0] > budget)
            return "used " + probes[0] + " probes; at most " + budget + " are allowed for a " + size + " grid";
        if (p == null || p.length != 2) return "returned " + (p == null ? 0 : p.length) + " numbers, not [r, c]";
        int r = p[0], c = p[1];
        String cell = "[" + r + ", " + c + "]";
        if (r < 0 || r >= rows || c < 0 || c >= cols) return "returned " + cell + ", outside the grid";
        int[] dr = {-1, 1, 0, 0}, dc = {0, 0, -1, 1};
        for (int k = 0; k < 4; k++) {
            int nr = r + dr[k], nc = c + dc[k];
            if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && grid[nr][nc] < grid[r][c])
                return "cell " + cell + " is not a local minimum";
        }
        return "ok";
    }
}
