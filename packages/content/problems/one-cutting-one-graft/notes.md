**Approaches**
- Build every result and compare it with all earlier ones by matching children recursively. It works, but there can be up to 59 * 60 grafts to build and more than a thousand different results to compare with.
- Expected: give every tree a canonical form, build the results and put their forms in a set. The form of a node is the sorted list of the forms of its children, as nested brackets or, better, as a small number from a table `sorted child numbers -> number`. Equal numbers then mean equal shapes.
- Less work per graft: only the nodes from the leaf up to the root change. Compute the numbers of `garden` once, then for each leaf and each **different** cutting walk up and replace one child number at each step. The number that the root gets names the result.

**Shortcut**
The answer is (different kinds of leaves in `garden`) * (different cutting shapes in `donor`). Two leaves are of the same kind when the shapes of the subtrees on the way from the root to the leaf are the same, step by step.

Why no two other choices give the same tree: say the cutting `X` goes below child `A` of the root in one result and `Y` below child `B` in the other. Equal results leave, after removing what they share, `{A + X, B} = {A, B + Y}`. `A + X` is larger than `A`, so it must equal `B + Y`, and `A` must equal `B`. The same argument one level down continues until the leaf itself, where `X = Y`. A candidate does not need this, but may use it only with a reason.

**Common wrong turns**
- Multiplying the number of leaves by the number of cuttings without removing equal ones.
- Calling two leaves equal because they have the same depth, or the same parent shape. The whole way up counts.
- Forgetting to sort the children's forms, or joining them without brackets, so that different shapes get the same text.
- Comparing trees by sizes, depths or numbers of children: different shapes can agree in all of these.
- Assuming that parents come before children, or that the root is node 0.
- A `garden` of one node: its root is a leaf.
- Replacing the leaf by the cutting. The leaf stays and gets a child.

**Hint ladder**
1. How would you decide whether two rooted trees are the same when the children have no order?
2. Can you turn a tree into a value, so that equal trees have equal values?
3. After a graft, for which nodes of `garden` does that value change?

**Follow-ups**
- Up to 10^5 nodes each. (Use the shortcut. Number the shapes bottom-up without recursion. Two leaves are of the same kind when the pairs (kind of parent, own shape) are equal, which a walk from the root settles in one pass.)
- The cutting may go under any node, not only a leaf. (The product still holds, with kinds of nodes instead of kinds of leaves: try to adapt the argument.)
- The trees have no root. (Root each at its centre, or at both centres if there are two, and take the smaller form.)
- The order of the children matters. (Do not sort; then no two leaves are of the same kind.)
