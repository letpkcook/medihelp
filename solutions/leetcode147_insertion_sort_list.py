# 147. Insertion Sort List
# https://leetcode.com/problems/insertion-sort-list/
#
# Given the head of a singly linked list, sort the list using insertion sort,
# and return the sorted list's head.


# Definition for singly-linked list.
class ListNode:
    def __init__(self, val=0, next=None):
        self.val = val
        self.next = next


class Solution:
    def insertionSortList(self, head: ListNode) -> ListNode:
        if not head:
            return head
        dummy = ListNode(0)
        curr = head

        while curr:
            next_node = curr.next
            # Find the correct position to insert curr
            prev = dummy
            while prev.next and prev.next.val < curr.val:
                prev = prev.next
            # Insert curr between prev and prev.next
            curr.next = prev.next
            prev.next = curr
            curr = next_node

        return dummy.next
