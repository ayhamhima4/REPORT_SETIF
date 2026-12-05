# Security Specification — بلّغ سطيف (Bellagh Setif)

## 1. Data Invariants
- Every document ID in `/reports/{reportId}` and `/app_meta/{metaId}` must match `^[a-zA-Z0-9_\-]+$` and be at most 128 characters (`isValidId`).
- A report must strictly contain only the 16 blueprint-declared fields (`hasAll` + `hasOnly`), with no shadow fields.
- `category` must be one of `pothole`, `streetlight`, `transport`, `water_leak`.
- `status` on creation must be `جديد`, and on update must be one of `جديد`, `قيد الإصلاح`, `تصلح`.
- `severity` must be an integer in `1..5`; `reports_count` must be `>= 1` (and `1` on create).
- `score` must equal `severity * 10 + reports_count * 5 + (nearSchoolOrHospital ? 15 : 0)`.
- Coordinates must stay within Setif bounding box (`lat` in `35.8..36.5`, `lng` in `4.8..6.0`).
- Timestamps `createdAt` and `updatedAt` must match `request.time`; `createdAt`, `trackingNumber`, `category`, `lat`, `lng` are immutable after creation.
- Merge updates (`isMergeReportAction`) are blocked once a report reaches `تصلح`, and must increment `reports_count` by exactly `1`.
- List queries require an explicit `limit <= 200`.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Shadow Field Injection on Create**: `{ ...validReport, isAdminVerified: true }` -> denied by `hasOnly`.
2. **Invalid Category**: `{ ...validReport, category: "unknown" }` -> denied by category allowlist.
3. **Out-of-Range Severity**: `{ ...validReport, severity: 9 }` -> denied by `1..5` check.
4. **Tampered Score**: `{ ...validReport, severity: 2, reports_count: 1, nearSchoolOrHospital: false, score: 999 }` -> denied by score invariant.
5. **Fake Client Timestamp**: `{ ...validReport, createdAt: "2020-01-01T00:00:00Z" }` -> denied by `createdAt == request.time`.
6. **Non-Initial Status on Create**: `{ ...validReport, status: "تصلح" }` -> denied by `status == 'جديد'`.
7. **ID Poisoning**: Document ID > 128 chars or containing spaces/slashes -> denied by `isValidId`.
8. **Summary Resource Exhaustion**: `summary` > 500 chars -> denied by `.size() <= 500`.
9. **Immutable Field Mutation on Update**: Updating `trackingNumber` or `createdAt` -> denied by immutability check.
10. **Merging into Fixed Report**: Incrementing `reports_count` when `existing().status == 'تصلح'` -> denied by `existing().status != 'تصلح'`.
11. **Unbounded List Scraping**: `getDocs(collection(db, 'reports'))` without `limit` -> denied by `request.query.limit <= 200`.
12. **Arbitrary Delete**: `deleteDoc(doc(db, 'reports', id))` -> denied by `allow delete: if false`.
