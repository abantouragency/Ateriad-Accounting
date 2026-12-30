# نمودار رابطه‌ها

```mermaid
erDiagram
    funds ||--o{ records : "شامل"
    records ||--o{ record_checks : "موارد انطباق"
    audit_log }o..|| records : "رد پا (entity_id)"
    sync_batches }o..|| funds : "تلفیق پشتیبان"

    funds {
        TEXT id PK
        TEXT title
        TEXT type
        INTEGER cap
        INTEGER archived
    }
    records {
        TEXT id PK
        TEXT fund_id FK
        TEXT status
        INTEGER accepted
        TEXT doc_date
        INTEGER amount_total
        JSON raw
    }
    record_checks {
        INTEGER id PK
        TEXT record_id FK
        TEXT key
        TEXT level
        TEXT ref
        INTEGER accepted
        TEXT accepted_by
    }
    settings {
        TEXT key PK
        TEXT value
    }
    meta {
        TEXT key PK
        TEXT value
    }
    audit_log {
        INTEGER id PK
        INTEGER at
        TEXT action
        TEXT entity
        TEXT entity_id
    }
    sync_batches {
        INTEGER id PK
        INTEGER at
        TEXT device_id
        TEXT result
    }
    schema_migrations {
        TEXT id PK
        INTEGER applied_at
    }
```

نکته‌ها:
- `records.raw` برای هم‌ارزی کامل با مدل PWA؛ ستون‌های تخت فقط برای پرس‌وجو و گزارش‌اند.
- `record_checks.accepted` همان «پذیرش با نام مجوزدهنده» است؛ گزارش‌های `/api/reports/exceptions` روی همین جدول ساخته می‌شوند.
