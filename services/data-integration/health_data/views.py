import hashlib
import json
import logging
import os
from decimal import Decimal, InvalidOperation
from datetime import timedelta

from django.db import DatabaseError, transaction
from django.http import JsonResponse
from django.utils.dateparse import parse_datetime
from django.utils.timezone import is_naive, now
from django.views.decorators.csrf import csrf_exempt

from .models import (
    CareCirclePermission,
    ClinicalContextEvent,
    ConsentState,
    FailedIngestionEvent,
    NormalizedHealthData,
    PatientDataSource,
    RawIncomingRecord,
)
from .event_bus import EventBusAdapter
from .consumers import handle_profile_event

logger = logging.getLogger(__name__)


ALLOWED_UNITS = {
    "steps": "count",
    "heart_rate": "bpm",
    "sleep": "minutes",
}
DATA_TYPES = {
    "steps": "activity",
    "heart_rate": "vital",
    "sleep": "sleep",
}
MAX_PAGE_SIZE = 100
MANUAL_READING_FIELDS = {
    "steps": ("steps", "activity", "count", True, False),
    "heartRate": ("heart_rate", "vital", "bpm", False, False),
    "systolicBp": (
        "systolic_blood_pressure",
        "vital",
        "mmHg",
        True,
        False,
    ),
    "diastolicBp": (
        "diastolic_blood_pressure",
        "vital",
        "mmHg",
        True,
        False,
    ),
    "bloodSugar": ("blood_glucose", "vital", "mg/dL", False, False),
    "oxygenSaturation": ("spo2", "vital", "%", False, False),
    "sleepHours": ("sleep", "sleep", "minutes", False, True),
}


def _parse_timestamp(value, field_name, optional=False):
    if value is None and optional:
        return None
    if not isinstance(value, str):
        raise ValueError(f"{field_name} must be an ISO-8601 timestamp.")
    parsed = parse_datetime(value)
    if parsed is None or is_naive(parsed):
        raise ValueError(f"{field_name} must include a timezone.")
    return parsed


def _get_or_create_source(patient_id, source_name, source_type):
    source_system, _ = PatientDataSource.objects.get_or_create(
        patient_id=patient_id,
        source_name=source_name,
        defaults={
            "source_type": source_type,
            "protocol": "REST",
            "status": "active",
        },
    )
    return source_system


def _update_sync_status(source_system, status, error=None):
    timestamp = now()
    source_system.last_sync_at = timestamp
    source_system.last_sync_status = status
    source_system.last_sync_error = error
    update_fields = ["last_sync_at", "last_sync_status", "last_sync_error"]
    if status == "succeeded":
        source_system.last_data_received_at = timestamp
        update_fields.append("last_data_received_at")
    source_system.save(update_fields=update_fields)


def _idempotency_key(request):
    value = request.headers.get("Idempotency-Key", "").strip()
    if not value or len(value) > 128:
        raise ValueError("A valid Idempotency-Key header is required.")
    return value


class IdempotencyConflict(ValueError):
    pass


def _start_ingestion(patient_id, source_name, source_type, record_type, payload, key):
    with transaction.atomic():
        source_system = _get_or_create_source(
            patient_id,
            source_name,
            source_type,
        )
        raw_record = (
            RawIncomingRecord.objects.filter(
                patient_id=patient_id,
                idempotency_key=key,
            )
            .first()
        )
        if raw_record is not None:
            if raw_record.record_type != record_type or raw_record.payload != payload:
                raise IdempotencyConflict(
                    "This Idempotency-Key was already used for a different request."
                )
            _update_sync_status(source_system, "processing")
            if raw_record.processing_status == "processed":
                _update_sync_status(source_system, "succeeded")
                return source_system, raw_record, False
            raw_record.processing_status = "processing"
            raw_record.processing_error = None
            raw_record.save(
                update_fields=["processing_status", "processing_error"]
            )
            return source_system, raw_record, True

        _update_sync_status(source_system, "processing")
        raw_record = RawIncomingRecord.objects.create(
            patient_id=patient_id,
            source_system=source_system,
            record_type=record_type,
            payload=payload,
            received_at=now(),
            processing_status="processing",
            idempotency_key=key,
        )
        return source_system, raw_record, True


def _fail_ingestion(source_system, raw_record, error, status=400):
    raw_record.processing_status = "failed"
    raw_record.processing_error = error
    raw_record.save(update_fields=["processing_status", "processing_error"])
    _update_sync_status(source_system, "failed", error)
    return JsonResponse({"error": error}, status=status)


def _validate_payload(payload):
    if not isinstance(payload, dict):
        raise ValueError("The request body must be a JSON object.")

    patient_id = payload.get("patientId")
    if type(patient_id) is not int or patient_id <= 0:
        raise ValueError("patientId must be a positive integer.")

    readings = payload.get("readings")
    if not isinstance(readings, list):
        raise ValueError("readings must be a list.")

    _parse_timestamp(payload.get("syncedAt"), "syncedAt")
    validated_readings = []
    source_names = set()

    for index, reading in enumerate(readings):
        field_prefix = f"readings[{index}]"
        if not isinstance(reading, dict):
            raise ValueError(f"{field_prefix} must be an object.")

        metric_type = reading.get("metricType")
        if not isinstance(metric_type, str) or metric_type not in ALLOWED_UNITS:
            raise ValueError(f"{field_prefix}.metricType is unsupported.")

        unit = reading.get("unit")
        if unit != ALLOWED_UNITS[metric_type]:
            raise ValueError(f"{field_prefix}.unit is invalid for this metric.")

        try:
            value = Decimal(str(reading.get("value")))
        except (InvalidOperation, TypeError, ValueError):
            raise ValueError(f"{field_prefix}.value must be a number.") from None
        if not value.is_finite():
            raise ValueError(f"{field_prefix}.value must be finite.")
        if metric_type in {"steps", "sleep"} and value < 0:
            raise ValueError(f"{field_prefix}.value cannot be negative.")
        if metric_type == "steps" and value != value.to_integral_value():
            raise ValueError(f"{field_prefix}.value must be a whole number.")
        if metric_type == "heart_rate" and value < 0:
            raise ValueError(f"{field_prefix}.value cannot be negative.")
        if metric_type == "heart_rate" and (value <= 0 or value > 300):
            raise ValueError(f"{field_prefix}.heart_rate must be between 1 and 300 bpm.")

        source = reading.get("source")
        if not isinstance(source, str) or not source.strip() or len(source) > 50:
            raise ValueError(f"{field_prefix}.source is invalid.")

        observed_at = _parse_timestamp(
            reading.get("recordedAt"), f"{field_prefix}.recordedAt"
        )
        if observed_at > now():
            raise ValueError(f"{field_prefix}.recordedAt cannot be in the future.")
        context_data = {}
        for optional_time in ("startTime", "endTime"):
            if optional_time in reading:
                parsed_time = _parse_timestamp(
                    reading[optional_time],
                    f"{field_prefix}.{optional_time}",
                    optional=True,
                )
                if parsed_time is not None:
                    context_data[optional_time] = reading[optional_time]
        source_record_id = reading.get("sourceRecordId")
        if source_record_id is not None and (
            not isinstance(source_record_id, str)
            or not source_record_id.strip()
            or len(source_record_id) > 255
        ):
            raise ValueError(f"{field_prefix}.sourceRecordId is invalid.")
        source_names.add(source.strip())
        validated_readings.append(
            {
                "metric_code": metric_type,
                "value_numeric": value,
                "unit": unit,
                "observed_at": observed_at,
                "context_data": context_data or None,
                "source_record_id": source_record_id,
            }
        )

    if len(source_names) > 1:
        raise ValueError("All readings in one sync must use the same source.")

    source_name = next(iter(source_names), "health_connect")
    return patient_id, source_name, validated_readings


def _fallback_source_record_id(source_name, reading):
    identity = json.dumps(
        [
            source_name,
            reading["metric_code"],
            str(reading["value_numeric"]),
            reading["unit"],
            reading["observed_at"].isoformat(),
            reading["context_data"],
        ],
        sort_keys=True,
        separators=(",", ":"),
    )
    digest = hashlib.sha256(identity.encode("utf-8")).hexdigest()
    return f"derived:{digest}"


@csrf_exempt
def health_data(request):
    if request.method != "POST":
        return JsonResponse({"error": "Use POST."}, status=405)

    try:
        payload = json.loads(request.body)
    except (json.JSONDecodeError, UnicodeDecodeError, ValueError) as error:
        return JsonResponse({"error": str(error)}, status=400)

    if not isinstance(payload, dict):
        return JsonResponse({"error": "The request body must be a JSON object."}, status=400)
    patient_id = payload.get("patientId")
    if type(patient_id) is not int or patient_id <= 0:
        return JsonResponse(
            {"error": "patientId must be a positive integer."},
            status=400,
        )
    try:
        key = _idempotency_key(request)
        source_system, raw_record, should_process = _start_ingestion(
            patient_id,
            "health_connect",
            "health_connect",
            "health_connect_sync",
            payload,
            key,
        )
    except IdempotencyConflict as error:
        return JsonResponse({"error": str(error)}, status=409)
    except ValueError as error:
        return JsonResponse({"error": str(error)}, status=400)

    if not should_process:
        normalized_count = raw_record.normalized_readings.count()
        return JsonResponse(
            {
                "patientId": patient_id,
                "rawRecordId": raw_record.raw_record_id,
                "normalizedCount": normalized_count,
                "duplicateCount": 0,
                "duplicateRequest": True,
            },
            status=200,
        )

    try:
        validated_patient_id, source_name, readings = _validate_payload(payload)
        if validated_patient_id != patient_id:
            raise ValueError("patientId changed while validating the request.")
    except ValueError as error:
        return _fail_ingestion(source_system, raw_record, str(error))

    normalized_rows = [
        NormalizedHealthData(
            patient_id=patient_id,
            data_type=DATA_TYPES[reading["metric_code"]],
            metric_code=reading["metric_code"],
            value_numeric=reading["value_numeric"],
            unit=reading["unit"],
            observed_at=reading["observed_at"],
            source_record_id=reading["source_record_id"]
            or _fallback_source_record_id(source_name, reading),
            source_system=source_system,
            quality_status=("suspect" if reading["metric_code"] == "steps" and reading["value_numeric"] == 0 else "valid"),
            confidence_score=Decimal("0.8500"),
            twin_eligibility=True,
            context_data=reading["context_data"],
            raw_record=raw_record,
        )
        for reading in readings
    ]
    try:
        with transaction.atomic():
            if normalized_rows:
                NormalizedHealthData.objects.bulk_create(
                    normalized_rows,
                    ignore_conflicts=True,
                )
            raw_record.processing_status = "processed"
            raw_record.processing_error = None
            raw_record.save(
                update_fields=["processing_status", "processing_error"]
            )
            _update_sync_status(source_system, "succeeded")
    except DatabaseError as error:
        return _fail_ingestion(source_system, raw_record, str(error), status=500)

    normalized_count = raw_record.normalized_readings.count()
    duplicate_count = len(normalized_rows) - normalized_count
    return JsonResponse(
        {
            "patientId": patient_id,
            "rawRecordId": raw_record.raw_record_id,
            "normalizedCount": normalized_count,
            "duplicateCount": duplicate_count,
            "duplicateRequest": False,
        },
        status=201,
    )


@csrf_exempt
def manual_health_reading(request):
    if request.method != "POST":
        return JsonResponse({"error": "Use POST."}, status=405)

    try:
        payload = json.loads(request.body)
    except (json.JSONDecodeError, UnicodeDecodeError) as error:
        return JsonResponse({"error": str(error)}, status=400)
    if not isinstance(payload, dict):
        return JsonResponse(
            {"error": "The request body must be a JSON object."},
            status=400,
        )

    patient_id = payload.get("patientId")
    if type(patient_id) is not int or patient_id <= 0:
        return JsonResponse(
            {"error": "patientId must be a positive integer."},
            status=400,
        )
    try:
        key = _idempotency_key(request)
        source_system, raw_record, should_process = _start_ingestion(
            patient_id,
            "manual_entry",
            "manual_entry",
            "manual_health_reading",
            payload,
            key,
        )
    except IdempotencyConflict as error:
        return JsonResponse({"error": str(error)}, status=409)
    except ValueError as error:
        return JsonResponse({"error": str(error)}, status=400)

    if not should_process:
        normalized_count = raw_record.normalized_readings.count()
        return JsonResponse(
            {
                "patientId": patient_id,
                "rawRecordId": raw_record.raw_record_id,
                "normalizedCount": normalized_count,
                "duplicateCount": 0,
                "duplicateRequest": True,
            },
            status=200,
        )

    try:
        recorded_at = _parse_timestamp(payload.get("recordedAt"), "recordedAt")
        readings = payload.get("readings")
        if not isinstance(readings, dict):
            raise ValueError("readings must be an object.")
        if not readings:
            raise ValueError("Enter at least one manual reading.")

        unsupported_fields = set(readings) - set(MANUAL_READING_FIELDS)
        if unsupported_fields:
            raise ValueError(
                f"Unsupported manual reading field: {sorted(unsupported_fields)[0]}."
            )
        if ("systolicBp" in readings) != ("diastolicBp" in readings):
            raise ValueError(
                "Systolic and diastolic blood pressure must be entered together."
            )

        normalized_readings = []
        for request_field, (
            metric_code,
            data_type,
            unit,
            whole_number,
            convert_hours_to_minutes,
        ) in MANUAL_READING_FIELDS.items():
            if request_field not in readings:
                continue
            try:
                value = Decimal(str(readings[request_field]))
            except (InvalidOperation, TypeError, ValueError):
                raise ValueError(f"{request_field} must be a number.") from None
            if not value.is_finite() or value < 0:
                raise ValueError(f"{request_field} must be a finite non-negative number.")
            if request_field != "steps" and value == 0:
                raise ValueError(f"{request_field} must be greater than zero.")
            if whole_number and value != value.to_integral_value():
                raise ValueError(f"{request_field} must be a whole number.")
            if value.as_tuple().exponent < -2:
                raise ValueError(f"{request_field} supports up to 2 decimal places.")
            if value.adjusted() > 9:
                raise ValueError(f"{request_field} is too large.")
            if request_field == "oxygenSaturation" and value > 100:
                raise ValueError("oxygenSaturation must be 100 or less.")
            if convert_hours_to_minutes:
                value *= 60
            normalized_readings.append(
                {
                    "metric_code": metric_code,
                    "data_type": data_type,
                    "unit": unit,
                    "value": value,
                }
            )
    except ValueError as error:
        return _fail_ingestion(source_system, raw_record, str(error))

    try:
        with transaction.atomic():
            rows = [
                NormalizedHealthData(
                    patient_id=patient_id,
                    data_type=reading["data_type"],
                    metric_code=reading["metric_code"],
                    value_numeric=reading["value"],
                    unit=reading["unit"],
                    observed_at=recorded_at,
                    source_record_id=f"{key}:{reading['metric_code']}",
                    source_system=source_system,
                    quality_status=("suspect" if reading["metric_code"] == "steps" and reading["value"] == 0 else "valid"),
                    confidence_score=Decimal("0.8500"),
                    twin_eligibility=True,
                    context_data={"entry_method": "manual"},
                    raw_record=raw_record,
                )
                for reading in normalized_readings
            ]
            NormalizedHealthData.objects.bulk_create(
                rows,
                ignore_conflicts=True,
            )
            raw_record.processing_status = "processed"
            raw_record.processing_error = None
            raw_record.save(
                update_fields=["processing_status", "processing_error"]
            )
            _update_sync_status(source_system, "succeeded")
    except DatabaseError as error:
        return _fail_ingestion(source_system, raw_record, str(error), status=500)

    normalized_count = raw_record.normalized_readings.count()
    duplicate_count = len(normalized_readings) - normalized_count
    return JsonResponse(
        {
            "patientId": patient_id,
            "rawRecordId": raw_record.raw_record_id,
            "normalizedCount": normalized_count,
            "duplicateCount": duplicate_count,
            "duplicateRequest": False,
        },
        status=201,
    )


@csrf_exempt
def health_note(request):
    if request.method != "POST":
        return JsonResponse({"error": "Use POST."}, status=405)

    try:
        payload = json.loads(request.body)
    except (json.JSONDecodeError, UnicodeDecodeError) as error:
        return JsonResponse({"error": str(error)}, status=400)
    if not isinstance(payload, dict):
        return JsonResponse(
            {"error": "The request body must be a JSON object."},
            status=400,
        )

    patient_id = payload.get("patientId")
    if type(patient_id) is not int or patient_id <= 0:
        return JsonResponse(
            {"error": "patientId must be a positive integer."},
            status=400,
        )
    try:
        key = _idempotency_key(request)
        source_system, raw_record, should_process = _start_ingestion(
            patient_id,
            "patient_notes",
            "manual_entry",
            "patient_note",
            payload,
            key,
        )
    except IdempotencyConflict as error:
        return JsonResponse({"error": str(error)}, status=409)
    except ValueError as error:
        return JsonResponse({"error": str(error)}, status=400)

    if not should_process:
        event = ClinicalContextEvent.objects.filter(raw_record=raw_record).first()
        if event is None:
            return JsonResponse(
                {"error": "The prior request is marked processed but has no event."},
                status=500,
            )
        return JsonResponse(
            {
                "patientId": patient_id,
                "rawRecordId": raw_record.raw_record_id,
                "contextEventId": event.context_event_id,
                "duplicateRequest": True,
            },
            status=200,
        )

    try:
        note_text = payload.get("note")
        if not isinstance(note_text, str) or not note_text.strip():
            raise ValueError("note must not be empty.")
        note_text = note_text.strip()
        if len(note_text) > 10000:
            raise ValueError("note must be 10,000 characters or fewer.")
    except ValueError as error:
        return _fail_ingestion(source_system, raw_record, str(error))

    event_time = now()
    try:
        with transaction.atomic():
            event = ClinicalContextEvent.objects.create(
                patient_id=patient_id,
                event_type="patient_note",
                event_time=event_time,
                effective_from=event_time,
                effective_until=event_time,
                event_data={"note": note_text},
                twin_relevance="contextual",
                raw_record=raw_record,
                source_system=source_system,
            )
            raw_record.processing_status = "processed"
            raw_record.processing_error = None
            raw_record.save(
                update_fields=["processing_status", "processing_error"]
            )
            _update_sync_status(source_system, "succeeded")
    except DatabaseError as error:
        return _fail_ingestion(source_system, raw_record, str(error), status=500)

    return JsonResponse(
        {
            "patientId": patient_id,
            "rawRecordId": raw_record.raw_record_id,
            "contextEventId": event.context_event_id,
            "duplicateRequest": False,
        },
        status=201,
    )


def _read_pagination(request):
    try:
        limit = int(request.GET.get("limit", 50))
        offset = int(request.GET.get("offset", 0))
    except ValueError:
        raise ValueError("limit and offset must be integers.") from None
    if limit < 1 or limit > MAX_PAGE_SIZE:
        raise ValueError(f"limit must be between 1 and {MAX_PAGE_SIZE}.")
    if offset < 0:
        raise ValueError("offset cannot be negative.")
    return limit, offset


def _apply_time_filters(request, queryset, field_name):
    since_value = request.GET.get("since")
    until_value = request.GET.get("until")
    since = _parse_timestamp(since_value, "since") if since_value else None
    until = _parse_timestamp(until_value, "until") if until_value else None
    if since and until and since > until:
        raise ValueError("since must not be later than until.")
    if since:
        queryset = queryset.filter(**{f"{field_name}__gte": since})
    if until:
        queryset = queryset.filter(**{f"{field_name}__lte": until})
    return queryset


def _paginated_response(queryset, request, serializer):
    try:
        limit, offset = _read_pagination(request)
        queryset = _apply_time_filters(request, queryset, "observed_at")
    except ValueError as error:
        return JsonResponse({"error": str(error)}, status=400)

    total = queryset.count()
    records = queryset[offset : offset + limit]
    return JsonResponse(
        {
            "count": total,
            "limit": limit,
            "offset": offset,
            "nextOffset": offset + limit if offset + limit < total else None,
            "results": [serializer(record) for record in records],
        }
    )


def _serialize_reading(record):
    return {
        "normalizedDataId": record.normalized_data_id,
        "patientId": record.patient_id,
        "dataType": record.data_type,
        "metricCode": record.metric_code,
        "valueNumeric": record.value_numeric,
        "valueText": record.value_text,
        "unit": record.unit,
        "observedAt": record.observed_at,
        "sourceName": record.source_system.source_name,
        "sourceType": record.source_system.source_type,
        "sourceRecordId": record.source_record_id,
        "rawRecordId": record.raw_record_id,
        "qualityStatus": record.quality_status,
        "qualityScore": float(record.confidence_score or 0),
        "timezone": record.timezone,
        "enteredById": record.entered_by_id,
        "enteredByRole": record.entered_by_role,
        "contextData": record.context_data,
    }


def _normalized_readings(request, patient_id, source_type=None):
    if request.method != "GET":
        return JsonResponse({"error": "Use GET."}, status=405)
    queryset = NormalizedHealthData.objects.filter(
        patient_id=patient_id
    ).select_related("source_system")
    if source_type is not None:
        queryset = queryset.filter(source_system__source_type=source_type)
    queryset = queryset.order_by("-observed_at", "-normalized_data_id")
    return _paginated_response(queryset, request, _serialize_reading)


def wearable_readings(request, patient_id):
    return _normalized_readings(request, patient_id, "health_connect")


def manual_readings(request, patient_id):
    return _normalized_readings(request, patient_id, "manual_entry")


def historical_health_records(request, patient_id):
    return _normalized_readings(request, patient_id)


def _context_events(request, patient_id, notes_only):
    if request.method != "GET":
        return JsonResponse({"error": "Use GET."}, status=405)
    queryset = ClinicalContextEvent.objects.filter(patient_id=patient_id)
    if notes_only:
        queryset = queryset.filter(event_type="patient_note")
    try:
        limit, offset = _read_pagination(request)
        queryset = _apply_time_filters(request, queryset, "event_time")
    except ValueError as error:
        return JsonResponse({"error": str(error)}, status=400)

    total = queryset.count()
    records = queryset.select_related("source_system").order_by(
        "-event_time", "-context_event_id"
    )[offset : offset + limit]
    return JsonResponse(
        {
            "count": total,
            "limit": limit,
            "offset": offset,
            "nextOffset": offset + limit if offset + limit < total else None,
            "results": [
                {
                    "contextEventId": event.context_event_id,
                    "patientId": event.patient_id,
                    "eventType": event.event_type,
                    "eventTime": event.event_time,
                    "effectiveFrom": event.effective_from,
                    "effectiveUntil": event.effective_until,
                    "eventData": event.event_data,
                    "twinRelevance": event.twin_relevance,
                    "sourceName": event.source_system.source_name,
                    "rawRecordId": event.raw_record_id,
                }
                for event in records
            ],
        }
    )


def patient_notes(request, patient_id):
    return _context_events(request, patient_id, notes_only=True)


def clinical_context(request, patient_id):
    return _context_events(request, patient_id, notes_only=False)


def sync_status(request, patient_id):
    if request.method != "GET":
        return JsonResponse({"error": "Use GET."}, status=405)
    sources = PatientDataSource.objects.filter(patient_id=patient_id).order_by(
        "data_source_id"
    )
    return JsonResponse(
        {
            "patientId": patient_id,
            "sources": [
                {
                    "sourceId": source.data_source_id,
                    "sourceName": source.source_name,
                    "sourceType": source.source_type,
                    "lastSyncAt": source.last_sync_at,
                    "lastSyncStatus": source.last_sync_status,
                    "lastSyncError": source.last_sync_error,
                    "lastDataReceivedAt": source.last_data_received_at,
                }
                for source in sources
            ],
        }
    )


def _gateway_identity(request):
    user_id = request.headers.get("X-User-Id")
    roles_header = request.headers.get("X-User-Roles", "")
    roles = {role.strip().lower() for role in roles_header.replace("|", ",").split(",") if role.strip()}
    if not user_id:
        return None, {"member"}
    return str(user_id), roles


def _authorization(request, patient_id, submit=False):
    user_id, roles = _gateway_identity(request)
    if user_id is None:
        return True
    if "member" in roles:
        if str(user_id) != str(patient_id):
            return False
    elif "doctor" in roles or "care_circle_member" in roles:
        if not submit:
            permission = CareCirclePermission.objects.filter(
                patient_id=patient_id,
                subject_id=user_id,
                permission="submit_observation",
                active=True,
            ).exists()
            if not permission:
                return False
        elif not CareCirclePermission.objects.filter(
            patient_id=patient_id,
            subject_id=user_id,
            permission="submit_observation",
            active=True,
        ).exists():
            return False
    else:
        return False
    return True


def _consent_active(patient_id, request):
    user_id, _ = _gateway_identity(request)
    if user_id is None:
        return True
    return ConsentState.objects.filter(patient_id=patient_id, active=True).exists()


def _quality_assessment(metric, value, source):
    invalid = False
    suspect = False
    plausible = {
        "heart_rate": (1, 300),
        "resting_heart_rate": (20, 220),
        "spo2": (50, 100),
        "systolic_blood_pressure": (50, 260),
        "diastolic_blood_pressure": (30, 160),
        "steps": (0, 100000),
        "active_minutes": (0, 1440),
        "sleep_duration": (0, 1440),
        "sleep_efficiency": (0, 100),
        "hrv": (0, 500),
        "water_intake": (0, 10000),
    }
    limits = plausible.get(metric)
    if limits is not None:
        low, high = limits
        if value < low or value > high:
            invalid = True
    if metric == "heart_rate" and (value > 220 or value < 40):
        suspect = True
    if metric == "resting_heart_rate" and value >= 135:
        suspect = True
    if metric == "steps" and value == 0:
        suspect = True
    if metric == "spo2" and value < 90:
        suspect = True
    score = 0.55
    score += 0.20 if source and source != "unknown" else 0
    score += 0.15 if not invalid and not suspect else 0.05
    if suspect:
        score -= 0.10
    score = max(0.0, min(1.0, score))
    status = "invalid" if invalid else ("suspect" if suspect else "valid")
    return status, round(score, 4)


def _parse_observation_timestamp(value):
    timestamp = _parse_timestamp(value, "timestamp")
    if timestamp > now():
        raise ValueError("timestamp cannot be in the future.")
    return timestamp


def _canonical_unit(metric, unit):
    canonical = {
        "heart_rate": "bpm",
        "resting_heart_rate": "bpm",
        "systolic_bp": "mmHg",
        "diastolic_bp": "mmHg",
        "systolic_blood_pressure": "mmHg",
        "diastolic_blood_pressure": "mmHg",
        "steps": "count",
        "spo2": "percent",
        "active_minutes": "minutes",
        "sleep_duration": "minutes",
        "sleep_efficiency": "percent",
        "hrv": "ms",
        "water_intake": "ml",
        "meal_intake": "count",
        "blood_glucose": "mg/dL",
    }
    expected = canonical.get(metric)
    accepted = {
        "spo2": {"percent", "%"},
        "sleep_duration": {"minutes", "min", "hour", "hours"},
        "active_minutes": {"minutes", "min"},
        "heart_rate": {"bpm"},
        "resting_heart_rate": {"bpm"},
        "hrv": {"ms", "milliseconds"},
    }
    if expected is None:
        return unit
    if unit not in accepted.get(metric, {expected}):
        raise ValueError(f"Unsupported unit for {metric}.")
    return expected


def _entered_role(request):
    _, roles = _gateway_identity(request)
    for role in ("member", "doctor", "care_circle_member"):
        if role in roles:
            return role
    return "member"


@csrf_exempt
def observations_check_in(request):
    if request.method != "POST":
        return JsonResponse({"error": "Use POST."}, status=405)
    try:
        payload = json.loads(request.body)
    except (json.JSONDecodeError, UnicodeDecodeError, ValueError) as error:
        return JsonResponse({"error": str(error)}, status=400)
    return _ingest_observation_payload(request, payload, "check_in")


@csrf_exempt
def observations_wearable_batch(request):
    if request.method != "POST":
        return JsonResponse({"error": "Use POST."}, status=405)
    try:
        payload = json.loads(request.body)
    except (json.JSONDecodeError, UnicodeDecodeError, ValueError) as error:
        return JsonResponse({"error": str(error)}, status=400)
    return _ingest_observation_payload(request, payload, "wearable")


def _ingest_observation_payload(request, payload, endpoint_type):
    if not isinstance(payload, dict):
        return JsonResponse({"error": "The request body must be a JSON object."}, status=400)
    patient_id = payload.get("patient_id", payload.get("patientId"))
    if type(patient_id) is not int or patient_id <= 0:
        return JsonResponse({"error": "patient_id must be a positive integer."}, status=400)
    if not _authorization(request, patient_id, submit=True):
        logger.warning("submission_forbidden patient_id=%s outcome=forbidden", patient_id)
        return JsonResponse({"error": "Forbidden."}, status=403)
    if not _consent_active(patient_id, request):
        logger.warning("consent_rejection patient_id=%s outcome=consent_rejected", patient_id)
        return JsonResponse({"error": "Active patient consent is required."}, status=403)

    observations = payload.get("observations")
    if observations is None:
        observations = payload.get("readings")
    if observations is None:
        observations = []
    if endpoint_type == "check_in":
        allowed = {"mood", "systolic_bp", "diastolic_bp", "meal_intake", "water_intake",
                   "symptom_notes", "symptom_severity", "day_type"}
        units = {
            "mood": "text", "systolic_bp": "mmHg", "diastolic_bp": "mmHg",
            "meal_intake": "count", "water_intake": "ml", "symptom_notes": "text",
            "symptom_severity": "count", "day_type": "text",
        }
        observations = [
            {"metric": key, "value": value,
             "timestamp": payload.get("timestamp"), "timezone": payload.get("timezone"),
             "unit": payload.get("unit", units[key]),
             "source": payload.get("source", "manual")}
            for key, value in payload.items() if key in allowed
        ]
    elif isinstance(observations, dict):
        observations = [observations]
    if not isinstance(observations, list):
        return JsonResponse({"error": "observations must be a list."}, status=400)

    key = request.headers.get("Idempotency-Key") or hashlib.sha256(
        json.dumps(payload, sort_keys=True, separators=(",", ":")).encode("utf-8")
    ).hexdigest()
    try:
        source_system, raw_record, should_process = _start_ingestion(
            patient_id,
            payload.get("source", "health_connect" if endpoint_type == "wearable" else "manual_entry"),
            "health_connect" if endpoint_type == "wearable" else "manual_entry",
            f"{endpoint_type}_observation_batch",
            payload,
            key,
        )
    except IdempotencyConflict as error:
        return JsonResponse({"error": str(error)}, status=409)
    if not should_process:
        return JsonResponse({"patient_id": patient_id, "duplicateRequest": True}, status=200)

    try:
        rows = []
        for index, observation in enumerate(observations):
            if not isinstance(observation, dict):
                raise ValueError(f"observations[{index}] must be an object.")
            metric = observation.get("metric") or observation.get("metricType")
            if not metric:
                raise ValueError(f"observations[{index}] metric is required.")
            supported_metrics = {
                "heart_rate", "resting_heart_rate", "steps", "spo2", "active_minutes",
                "sleep_duration", "hrv", "sleep_efficiency", "mood", "systolic_bp",
                "diastolic_bp", "meal_intake", "water_intake", "symptom_notes",
                "symptom_severity", "day_type",
            }
            if metric not in supported_metrics:
                raise ValueError(f"observations[{index}] metric is unsupported.")
            timestamp = _parse_observation_timestamp(
                observation.get("timestamp") or observation.get("recordedAt") or payload.get("timestamp")
            )
            timezone_name = observation.get("timezone") or payload.get("timezone")
            if not isinstance(timezone_name, str) or not timezone_name.strip():
                raise ValueError(f"observations[{index}] timezone is required.")
            source = observation.get("source") or payload.get("source")
            if not isinstance(source, str) or not source.strip():
                raise ValueError(f"observations[{index}] source is required.")
            unit = observation.get("unit")
            value = observation.get("value")
            if metric in {"symptom_notes"}:
                text = str(value).strip()
                if not text:
                    raise ValueError("symptom_notes must not be empty.")
                numeric = None
                canonical_unit = "text"
            else:
                try:
                    numeric = Decimal(str(value))
                except (InvalidOperation, TypeError, ValueError):
                    raise ValueError(f"observations[{index}] value must be a number.") from None
                if not numeric.is_finite():
                    raise ValueError(f"observations[{index}] value must be finite.")
                canonical_unit = _canonical_unit(metric, unit)
                if metric == "sleep_duration" and unit in {"hour", "hours"}:
                    numeric *= Decimal("60")
                    canonical_unit = "minutes"
                status, score = _quality_assessment(metric, float(numeric), source)
                if status == "invalid":
                    raise ValueError(f"observations[{index}] has a physiologically impossible value.")
            if metric in {"symptom_notes"}:
                status, score = "valid", 0.95
                text = str(value)
            else:
                text = None
            external_id = observation.get("external_record_id") or observation.get("sourceRecordId")
            dedup_source = f"{patient_id}:{metric}:{timestamp.isoformat()}:{source}:{external_id or ''}"
            dedup_key = hashlib.sha256(dedup_source.encode("utf-8")).hexdigest()
            rows.append(NormalizedHealthData(
                patient_id=patient_id,
                data_type="subjective" if metric in {"mood", "symptom_notes", "day_type"} else "vital",
                metric_code=metric,
                value_numeric=numeric,
                value_text=text,
                unit=canonical_unit,
                observed_at=timestamp,
                timezone=timezone_name,
                source_record_id=external_id or f"derived:{dedup_key}",
                source_system=source_system,
                quality_status=status,
                confidence_score=Decimal(str(score)),
                twin_eligibility=status in {"valid", "suspect", "corrected"},
                context_data={"timezone": timezone_name},
                entered_by_id=_gateway_identity(request)[0],
                entered_by_role=_entered_role(request),
                raw_record=raw_record,
            ))
    except ValueError as error:
        logger.warning("validation_failure patient_id=%s source=%s metric=%s timestamp=%s outcome=failed",
                       patient_id, payload.get("source", "unknown"), "batch", payload.get("timestamp"))
        return _fail_ingestion(source_system, raw_record, str(error))

    try:
        with transaction.atomic():
            NormalizedHealthData.objects.bulk_create(rows, ignore_conflicts=True)
            raw_record.processing_status = "processed"
            raw_record.processing_error = None
            raw_record.save(update_fields=["processing_status", "processing_error"])
            _update_sync_status(source_system, "succeeded")
    except DatabaseError as error:
        FailedIngestionEvent.objects.create(
            patient_id=patient_id,
            source=payload.get("source", "unknown"),
            metric="batch",
            timestamp=now(),
            payload=payload,
            failure_reason=str(error),
        )
        logger.error("processing_failure patient_id=%s source=%s metric=batch timestamp=%s outcome=failed",
                     patient_id, payload.get("source", "unknown"), payload.get("timestamp"))
        return _fail_ingestion(source_system, raw_record, str(error), status=500)

    bus = EventBusAdapter()
    published = 0
    for row in rows:
        if row.quality_status not in {"valid", "suspect", "corrected"}:
            continue
        try:
            saved_row = NormalizedHealthData.objects.filter(
                source_system=row.source_system,
                source_record_id=row.source_record_id,
            ).first()
            if saved_row is None:
                continue
            bus.publish("health.observation.normalized", {
                "patient_id": patient_id,
                "metric": saved_row.metric_code,
                "timestamp": saved_row.observed_at.isoformat(),
                "unit": saved_row.unit,
                "quality_status": saved_row.quality_status,
                "quality_score": float(saved_row.confidence_score or 0),
                "timezone": saved_row.timezone,
            }, patient_id)
            saved_row.published_at = now()
            saved_row.save(update_fields=["published_at"])
            published += 1
        except Exception as error:
            FailedIngestionEvent.objects.create(
                patient_id=patient_id,
                source=row.source_system.source_name,
                metric=row.metric_code,
                timestamp=row.observed_at,
                payload={"patient_id": patient_id, "metric": row.metric_code},
                failure_reason=str(error),
            )
            logger.error("publish_failure patient_id=%s source=%s metric=%s timestamp=%s outcome=failed",
                         patient_id, row.source_system.source_name, row.metric_code, row.observed_at)
    logger.info("submission_success patient_id=%s source=%s metric=batch timestamp=%s outcome=success",
                patient_id, payload.get("source", "unknown"), payload.get("timestamp"))
    return JsonResponse({
        "patient_id": patient_id,
        "rawRecordId": raw_record.raw_record_id,
        "normalizedCount": raw_record.normalized_readings.count(),
        "publishedCount": published,
        "duplicateRequest": False,
    }, status=201)


@csrf_exempt
def observations_clinical_context(request):
    if request.method != "POST":
        return JsonResponse({"error": "Use POST."}, status=405)
    try:
        payload = json.loads(request.body)
    except (json.JSONDecodeError, UnicodeDecodeError, ValueError) as error:
        return JsonResponse({"error": str(error)}, status=400)
    if not isinstance(payload, dict):
        return JsonResponse({"error": "The request body must be a JSON object."}, status=400)
    patient_id = payload.get("patient_id", payload.get("patientId"))
    if type(patient_id) is not int or patient_id <= 0:
        return JsonResponse({"error": "patient_id must be a positive integer."}, status=400)
    if not _authorization(request, patient_id, submit=True):
        return JsonResponse({"error": "Forbidden."}, status=403)
    if not _consent_active(patient_id, request):
        return JsonResponse({"error": "Active patient consent is required."}, status=403)
    _, roles = _gateway_identity(request)
    user_id, _ = _gateway_identity(request)
    entered_role = _entered_role(request)
    if user_id is not None and entered_role not in {"member", "doctor", "care_circle_member"}:
        return JsonResponse({"error": "Forbidden."}, status=403)
    event_type = payload.get("event_type")
    allowed = {"conditions", "medications", "medication_changes", "lab_results", "admissions", "discharges"}
    if event_type not in allowed:
        return JsonResponse({"error": "Unsupported clinical context event."}, status=400)
    try:
        event_time = _parse_observation_timestamp(payload.get("timestamp"))
    except ValueError as error:
        return JsonResponse({"error": str(error)}, status=400)
    key = request.headers.get("Idempotency-Key") or hashlib.sha256(
        json.dumps(payload, sort_keys=True, separators=(",", ":")).encode("utf-8")
    ).hexdigest()
    try:
        source_system, raw_record, should_process = _start_ingestion(
            patient_id, "clinical_context", "clinical_context",
            "clinical_context", payload, key,
        )
    except IdempotencyConflict as error:
        return JsonResponse({"error": str(error)}, status=409)
    if not should_process:
        event = ClinicalContextEvent.objects.filter(raw_record=raw_record).first()
        return JsonResponse({"contextEventId": event.context_event_id if event else None, "duplicateRequest": True}, status=200)
    event_data = dict(payload)
    event_data["entered_by_id"] = user_id
    event_data["entered_by_role"] = entered_role
    try:
        with transaction.atomic():
            event = ClinicalContextEvent.objects.create(
                patient_id=patient_id,
                event_type=event_type,
                event_time=event_time,
                effective_from=event_time,
                effective_until=event_time,
                event_data=event_data,
                twin_relevance="clinical",
                raw_record=raw_record,
                source_system=source_system,
            )
            raw_record.processing_status = "processed"
            raw_record.save(update_fields=["processing_status"])
    except DatabaseError as error:
        FailedIngestionEvent.objects.create(
            patient_id=patient_id, source="clinical_context", metric=event_type,
            timestamp=event_time, payload=payload, failure_reason=str(error),
        )
        return _fail_ingestion(source_system, raw_record, str(error), status=500)
    try:
        EventBusAdapter().publish("health.clinical_context.recorded", {
            "patient_id": patient_id,
            "event_type": event_type,
            "timestamp": event_time.isoformat(),
            "entered_by_id": user_id,
            "entered_by_role": entered_role,
        }, patient_id)
        event.published_at = now()
        event.save(update_fields=["published_at"])
    except Exception as error:
        FailedIngestionEvent.objects.create(
            patient_id=patient_id, source="clinical_context", metric=event_type,
            timestamp=event_time, payload=payload, failure_reason=str(error),
        )
    return JsonResponse({
        "patient_id": patient_id,
        "contextEventId": event.context_event_id,
        "duplicateRequest": False,
    }, status=201)


def _read_observations(request):
    if request.method != "GET":
        return JsonResponse({"error": "Use GET."}, status=405)
    patient_id = request.GET.get("patient_id") or request.GET.get("patientId")
    if not patient_id:
        return JsonResponse({"error": "patient_id is required."}, status=400)
    try:
        patient_id = int(patient_id)
    except ValueError:
        return JsonResponse({"error": "patient_id must be an integer."}, status=400)
    if not _authorization(request, patient_id, submit=False):
        return JsonResponse({"error": "Forbidden."}, status=403)
    if not _consent_active(patient_id, request):
        return JsonResponse({"error": "Active patient consent is required."}, status=403)
    try:
        return _paginated_response(
            NormalizedHealthData.objects.filter(patient_id=patient_id).select_related("source_system"),
            request,
            _serialize_reading,
        )
    except Exception as error:
        return JsonResponse({"error": str(error)}, status=400)


def health(request):
    db_ok = True
    bus_ok = EventBusAdapter().connectivity_ok()
    try:
        RawIncomingRecord.objects.exists()
    except Exception:
        db_ok = False
    status = 200 if db_ok and bus_ok else 503
    return JsonResponse({"status": "ok" if status == 200 else "degraded", "db": db_ok, "event_bus": bus_ok}, status=status)


@csrf_exempt
def profile_event(request):
    if request.method != "POST":
        return JsonResponse({"error": "Use POST."}, status=405)
    try:
        payload = json.loads(request.body)
    except (json.JSONDecodeError, UnicodeDecodeError, ValueError) as error:
        return JsonResponse({"error": str(error)}, status=400)
    topic = payload.get("topic") or payload.get("event_type")
    handled = handle_profile_event(topic, payload)
    return JsonResponse({"handled": handled})


@csrf_exempt
def openapi(request):
    return JsonResponse({
        "openapi": "3.0.3",
        "info": {"title": "DigiMe Health Data Integration Service", "version": "1.0.0"},
        "paths": {
            "/observations/check-in": {"post": {"summary": "Submit daily check-in observations"}},
            "/observations/wearable/batch": {"post": {"summary": "Submit wearable batch observations"}},
            "/observations/clinical-context": {"post": {"summary": "Submit clinical context"}},
            "/observations": {"get": {"summary": "Read patient observations"}},
            "/health": {"get": {"summary": "Database and event bus health"}},
        },
    })
