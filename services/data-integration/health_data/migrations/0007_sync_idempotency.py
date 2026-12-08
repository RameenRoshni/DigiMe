from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("health_data", "0006_move_manual_and_notes_to_pipeline"),
    ]

    operations = [
        migrations.AddField(
            model_name="patientdatasource",
            name="last_sync_at",
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="patientdatasource",
            name="last_sync_status",
            field=models.CharField(default="never", max_length=20),
        ),
        migrations.AddField(
            model_name="patientdatasource",
            name="last_sync_error",
            field=models.TextField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="rawincomingrecord",
            name="idempotency_key",
            field=models.CharField(blank=True, max_length=128, null=True),
        ),
        migrations.AddConstraint(
            model_name="rawincomingrecord",
            constraint=models.UniqueConstraint(
                condition=models.Q(("idempotency_key__isnull", False)),
                fields=("patient_id", "idempotency_key"),
                name="uniq_raw_patient_idem",
            ),
        ),
        migrations.AddField(
            model_name="normalizedhealthdata",
            name="source_record_id",
            field=models.CharField(blank=True, max_length=255, null=True),
        ),
        migrations.AddConstraint(
            model_name="normalizedhealthdata",
            constraint=models.UniqueConstraint(
                condition=models.Q(("source_record_id__isnull", False)),
                fields=("source_system", "source_record_id"),
                name="uniq_norm_source_record",
            ),
        ),
    ]
