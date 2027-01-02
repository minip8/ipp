**What this is testing**
First whether the candidate can write a linear regression by hand, then whether they see that all `p` of them come from one matrix.

**How it goes in an interview**
1. Write the plain version: for each gauge take the others and a constant, set up the normal equations, solve. O(p * (n p^2 + p^3)).
2. Ask what is computed again and again. All products of two columns are needed by nearly every fit: compute them once. That leaves O(n p^2 + p^4).
3. Ask for the `p` solutions from a single inverse: O(n p^2 + p^3).

**Why one inverse is enough**
Subtract its mean from every column; this takes care of the constant. Let `G` be the matrix of products of the centred columns and `Q` its inverse. For gauge `j`, let `b` be the vector with 1 at place `j` and `-w[k]` elsewhere, so that the centred columns times `b` are the residuals. They are at right angles to every other column, and their product with column `j` is the error. So `G b = error * e_j`, which means `b = error * (column j of Q)`. Place `j` of this says `error = 1 / Q[j][j]`, and the others `w[k] = -Q[j][k] / Q[j][j]`.

**Common wrong turns**
- Forgetting the constant. Put the means back for the prediction: `mean[j] + sum of w[k] * (now[k] - mean[k])`.
- A column of ones in the matrix is a correct alternative to centring, but it must not become a target.
- Using gauge `j` to predict itself: then all errors are 0.
- Recomputing the residuals for each gauge to get the error: right, O(n p^2) again.
- In C++ the time limit does not prove that one inverse was used. On our machine the largest test took about 5 ms with one inverse and 0.1 s with `p` solves that share the products, which passes. `p` complete fits took 0.4 to 1.2 s depending on the loop order, so they can land on either side of the limit. Ask for the cost.

**Hint ladder**
1. Which sums does the fit for gauge 0 need, and which of them does the fit for gauge 1 need too?
2. What do you know about the product of the residuals with each column that was used?
3. Write the weights and the 1 for gauge `j` itself as one vector and multiply it by the full matrix of products. What comes out?

**Follow-ups**
- What happens if one gauge is an exact combination of others, or if `p >= n`? The matrix has no inverse. Options: drop columns, or add a small number to the diagonal (ridge), which also changes the answers.
- When does this method lose accuracy, and what would you use then? Forming the products squares the condition number. A QR decomposition of the centred columns avoids that.
- A new row arrives every second and the oldest one leaves. Each changes the matrix by a term of rank one or two, so the inverse can be updated in O(p^2).
- `-Q[j][k] / sqrt(Q[j][j] * Q[k][k])` is the partial correlation of `j` and `k`. What does a 0 mean?
- How large must the difference between `value` and the real reading be before you call the gauge broken? Take `n`, `p` and `error` into account.
