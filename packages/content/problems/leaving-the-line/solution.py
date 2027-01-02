class Node:
    def __init__(self, ticket, next=None):
        self.ticket = ticket
        self.next = next


class Solution:
    def leave(self, node: Node) -> Node:
        """Takes the person of this node out of the line. Returns the node that is no longer part of it."""
        behind = node.next  # never None: at least the end marker is there
        node.ticket = behind.ticket
        node.next = behind.next
        return behind
