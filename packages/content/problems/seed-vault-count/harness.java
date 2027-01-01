// interview++ test harness for "seed-vault-count". Appended after the candidate's code in judged runs.
// Builds peek() over the test's drawers and returns the candidate's own answer; a bad address throws.
class SeedVaultCheck {
    public long countSeeds(int[] levels, int[] drawers) {
        final int[] sizes = levels.clone();
        final String[] broken = {null};
        java.util.function.ToIntFunction<int[]> peek = address -> {
            if (broken[0] != null) throw new IllegalStateException(broken[0]);
            boolean known = address.length == sizes.length;
            int at = 0;
            for (int d = 0; known && d < sizes.length; d++) {
                known = address[d] >= 0 && address[d] < sizes[d];
                at = at * sizes[d] + address[d];
            }
            if (!known) {
                broken[0] = "peek(" + java.util.Arrays.toString(address) + "): "
                    + (address.length == sizes.length ? "there is no such drawer"
                                                      : "an address has " + sizes.length + " numbers here");
                throw new IllegalStateException(broken[0]);
            }
            return drawers[at];
        };
        long answer = new Solution().countSeeds(levels, peek);
        if (broken[0] != null) throw new IllegalStateException(broken[0]);  // the candidate caught it
        return answer;
    }
}
