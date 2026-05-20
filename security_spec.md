# Security Specification - Ammarah Inventory Pro

## Data Invariants
1. A **Unit** must belong to a valid **Batch** and a valid **Product**.
2. A **Batch** must have a valid **Product**.
3. A **Sale** must have at least one **Unit**.
4. **Audit Logs** are immutable and can only be created.
5. **Users** can only modify their own profiles.
6. Only authenticated users can read data.

## The Dirty Dozen Payloads

1. **Identity Spoofing**: Attempt to create a user profile with a different UID.
2. **Resource Poisoning**: Large string in `category.name`.
3. **Orphaned Record**: Create a Batch for a non-existent Product ID.
4. **State Shortcut**: Directly setting a Unit to `SOLD` without a Sale ID.
5. **PII Leak**: Accessing another user's email field.
6. **Immutable Violation**: Changing `createdAt` on a Batch.
7. **Negative Price**: Creating a Product with a negative price.
8. **Shadow Field**: Adding `isAdmin: true` to a user profile.
9. **Unauthorized Query**: Listing all products without being logged in.
10. **Delete Chaos**: Deleting a warehouse that still has stock (relational check).
11. **Bulk Exhaustion**: Adding 10,000 units in one batch (simulated via rule limits).
12. **Status Lock Bypass**: Modifying a `SOLD` unit's warehouse.

## Rules Test Runner
(Implemented in firestore.rules.test.ts)
