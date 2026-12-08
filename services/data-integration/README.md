# DigiMe Django health-data ingestion

The API uses the four core data-integration tables:

1. `patient_data_sources` tracks Health Connect and manual sources for a patient.
2. `raw_incoming_records` preserves each complete app sync as JSON.
3. `normalized_health_data` stores validated step, heart-rate, sleep, blood
   pressure, blood-glucose, and SpO2 readings separately, linked to the raw
   record and source.
4. `clinical_context_events` stores patient notes as context events linked to
   their raw records and sources.

The existing `health_readings` table is preserved, but this API no longer
writes summary rows to it. Kafka is not part of this sample yet.
The service organizes and validates information for analysis and doctor
review; it does not diagnose conditions or prescribe medication.

Manual values use the `POST /api/manual-readings/` endpoint. Each submission
is preserved in `raw_incoming_records` and expanded into one
`normalized_health_data` row per metric. It supports steps, heart rate,
systolic/diastolic blood pressure, blood sugar (mg/dL), SpO2, and sleep.
Blood pressure must be entered as a pair; sleep is normalized to minutes.

Health notes use `POST /api/health-notes/`. Each original note is preserved in
`raw_incoming_records` and represented in `clinical_context_events` as a
`patient_note` event. Notes are limited to 10,000 characters. Migration
`0006_move_manual_and_notes_to_pipeline` copies existing manual and note rows
into the core tables before removing the two legacy tables.

## Retrieval, duplicate prevention, and sync

The following read-only endpoints return paginated JSON with `count`,
`limit`, `offset`, `nextOffset`, and `results`:

| Endpoint | Data |
| --- | --- |
| `GET /api/patients/<patient_id>/wearable-readings/` | Health Connect readings |
| `GET /api/patients/<patient_id>/manual-readings/` | Manual normalized readings |
| `GET /api/patients/<patient_id>/health-records/` | All normalized readings |
| `GET /api/patients/<patient_id>/notes/` | Patient notes |
| `GET /api/patients/<patient_id>/clinical-context/` | All clinical context events |
| `GET /api/patients/<patient_id>/sync-status/` | Per-source sync status and last error |

Reading and event lists accept `limit` (default 50, maximum 100), `offset`
(default 0), and optional timezone-aware ISO-8601 `since` and `until`
timestamps.

All three ingestion endpoints require a unique `Idempotency-Key` header. The
same key and payload safely return the original result; reusing a key for a
different payload returns `409`. Health Connect records with a source record
identifier are deduplicated across separate syncs as well. If a source does
not provide an identifier, a deterministic fingerprint is used for wearable
data. Sync outcomes and validation failures are recorded on the source and raw
record.

The mobile app stores submissions in the device's encrypted Keychain/Keystore
when the server is unreachable and retries them when connectivity returns or
the app becomes active. A permanent API error is surfaced to the user rather
than retried indefinitely. The queue is bounded; connect and sync before it
fills. The app displays whether a new submission was saved remotely or queued
locally.

This local-only sample is unauthenticated and currently sends demo
`patientId: 1`. Before using real health data, validate the access token from
the existing authentication service and derive the integer patient ID from
that verified identity. Never trust a client-supplied patient ID in production.

## Run on Windows

From `DigiMeMobile\backend`, set the PostgreSQL password in the same terminal
used to run Django:

```powershell
$securePassword = Read-Host "PostgreSQL password for postgres" -AsSecureString
$env:POSTGRES_PASSWORD = [System.Net.NetworkCredential]::new("", $securePassword).Password
$env:PATH = "C:\Program Files\PostgreSQL\18\bin;" + $env:PATH
```

The defaults are database `digime_db`, user `postgres`, host `127.0.0.1`, and
port `5432`. Adjust `POSTGRES_USER`, `POSTGRES_DB`, or other `POSTGRES_*`
variables if your local PostgreSQL connection differs.

Apply pending migrations and start the API:

```powershell
.\.venv\Scripts\python.exe manage.py migrate
.\.venv\Scripts\python.exe manage.py test
.\.venv\Scripts\python.exe manage.py runserver 0.0.0.0:8000
```

The app posts to `POST /api/health-data/`. On a physical phone, set
`API_BASE_URL` in `DigiMeMobile\src\services\apiConfig.ts` to the PC's Wi-Fi
IPv4 address (for example `http://192.168.1.25:8000`). The phone and PC must be
on the same Wi-Fi and the development server must be allowed through the local
firewall. For an Android emulator, use `http://10.0.2.2:8000`.

Inspect saved data in pgAdmin:

```sql
SELECT * FROM patient_data_sources ORDER BY data_source_id DESC;
SELECT raw_record_id, patient_id, source_system_id, record_type,
       received_at, processing_status
FROM raw_incoming_records
ORDER BY raw_record_id DESC;
SELECT normalized_data_id, patient_id, data_type, metric_code,
       value_numeric, unit, observed_at, raw_record_id, source_system_id
FROM normalized_health_data
ORDER BY normalized_data_id DESC;
SELECT context_event_id, patient_id, event_type, event_time, event_data,
       raw_record_id, source_system_id
FROM clinical_context_events
ORDER BY event_time DESC;
```
