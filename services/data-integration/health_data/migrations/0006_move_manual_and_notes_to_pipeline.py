from decimal import Decimal

from django.db import migrations
from django.utils.timezone import now


def migrate_legacy_records(apps, schema_editor):
    database = schema_editor.connection.alias
    ManualReading = apps.get_model("health_data", "ManualReading")
    HealthNote = apps.get_model("health_data", "HealthNote")
    PatientDataSource = apps.get_model("health_data", "PatientDataSource")
    RawIncomingRecord = apps.get_model("health_data", "RawIncomingRecord")
    NormalizedHealthData = apps.get_model("health_data", "NormalizedHealthData")
    ClinicalContextEvent = apps.get_model("health_data", "ClinicalContextEvent")

    def source_for(patient_id, source_name, source_type, received_at):
        manager = PatientDataSource.objects.using(database)
        source = (
            manager.filter(patient_id=patient_id, source_name=source_name)
            .order_by("data_source_id")
            .first()
        )
        if source is None:
            source = manager.create(
                patient_id=patient_id,
                source_name=source_name,
                source_type=source_type,
                protocol="REST",
                status="active",
            )
        if (
            source.last_data_received_at is None
            or received_at > source.last_data_received_at
        ):
            source.last_data_received_at = received_at
            source.save(using=database, update_fields=["last_data_received_at"])
        return source

    for manual in ManualReading.objects.using(database).iterator():
        observed_at = manual.recorded_at
        received_at = manual.created_at or observed_at
        source = source_for(
            manual.patient_id,
            "manual_entry",
            "manual_entry",
            received_at,
        )
        values = []
        if manual.steps is not None:
            values.append(("steps", "activity", "count", Decimal(manual.steps)))
        if manual.heart_rate is not None:
            values.append(("heart_rate", "vital", "bpm", manual.heart_rate))
        if manual.systolic_bp is not None:
            values.append(
                (
                    "systolic_blood_pressure",
                    "vital",
                    "mmHg",
                    manual.systolic_bp,
                )
            )
        if manual.diastolic_bp is not None:
            values.append(
                (
                    "diastolic_blood_pressure",
                    "vital",
                    "mmHg",
                    manual.diastolic_bp,
                )
            )
        if manual.blood_sugar is not None:
            values.append(
                ("blood_glucose", "vital", manual.blood_sugar_unit, manual.blood_sugar)
            )
        if manual.sleep_hours is not None:
            values.append(
                ("sleep", "sleep", "minutes", manual.sleep_hours * Decimal(60))
            )

        payload_readings = {
            metric_code: str(value) for metric_code, _, _, value in values
        }
        raw_record = RawIncomingRecord.objects.using(database).create(
            patient_id=manual.patient_id,
            source_system=source,
            record_type="manual_health_reading_legacy_import",
            payload={
                "patientId": manual.patient_id,
                "recordedAt": observed_at.isoformat(),
                "readings": payload_readings,
            },
            received_at=received_at,
            processing_status="processed",
        )
        NormalizedHealthData.objects.using(database).bulk_create(
            [
                NormalizedHealthData(
                    patient_id=manual.patient_id,
                    metric_code=metric_code,
                    data_type=data_type,
                    value_numeric=value,
                    unit=unit,
                    observed_at=observed_at,
                    source_system=source,
                    quality_status="unverified",
                    twin_eligibility=False,
                    context_data={"entry_method": "manual", "legacy_import": True},
                    raw_record=raw_record,
                )
                for metric_code, data_type, unit, value in values
            ]
        )

    for note in HealthNote.objects.using(database).iterator():
        event_time = note.created_at or now()
        source = source_for(
            note.patient_id,
            "patient_notes",
            "manual_entry",
            event_time,
        )
        payload = {"patientId": note.patient_id, "note": note.note_text}
        raw_record = RawIncomingRecord.objects.using(database).create(
            patient_id=note.patient_id,
            source_system=source,
            record_type="patient_note_legacy_import",
            payload=payload,
            received_at=event_time,
            processing_status="processed",
        )
        ClinicalContextEvent.objects.using(database).create(
            patient_id=note.patient_id,
            event_type="patient_note",
            event_time=event_time,
            effective_from=event_time,
            effective_until=event_time,
            event_data={"note": note.note_text, "legacy_import": True},
            twin_relevance="contextual",
            raw_record=raw_record,
            source_system=source,
        )


class Migration(migrations.Migration):

    dependencies = [
        ("health_data", "0005_healthnote"),
    ]

    operations = [
        migrations.RunPython(
            migrate_legacy_records,
            reverse_code=migrations.RunPython.noop,
        ),
        migrations.DeleteModel(name="ManualReading"),
        migrations.DeleteModel(name="HealthNote"),
    ]
