from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("health_data", "0007_sync_idempotency"),
    ]

    operations = [
        migrations.AddField(
            model_name="normalizedhealthdata",
            name="timezone",
            field=models.CharField(blank=True, max_length=100, null=True),
        ),
        migrations.AddField(
            model_name="normalizedhealthdata",
            name="entered_by_id",
            field=models.CharField(blank=True, max_length=100, null=True),
        ),
        migrations.AddField(
            model_name="normalizedhealthdata",
            name="entered_by_role",
            field=models.CharField(blank=True, max_length=50, null=True),
        ),
        migrations.CreateModel(
            name="ConsentState",
            fields=[
                ("patient_id", models.PositiveIntegerField(primary_key=True, serialize=False)),
                ("active", models.BooleanField(default=False)),
                ("consent_type", models.CharField(default="health_data", max_length=100)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("event_id", models.CharField(blank=True, max_length=255)),
            ],
            options={"db_table": "consent_states"},
        ),
        migrations.CreateModel(
            name="CareCirclePermission",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("patient_id", models.PositiveIntegerField(db_index=True)),
                ("subject_id", models.CharField(db_index=True, max_length=100)),
                ("permission", models.CharField(max_length=100)),
                ("active", models.BooleanField(default=False)),
                ("updated_at", models.DateTimeField(auto_now=True)),
            ],
            options={
                "db_table": "care_circle_permissions",
                "constraints": [
                    models.UniqueConstraint(
                        fields=("patient_id", "subject_id", "permission"),
                        name="uniq_care_permission",
                    )
                ],
            },
        ),
        migrations.CreateModel(
            name="FailedIngestionEvent",
            fields=[
                ("failed_event_id", models.AutoField(primary_key=True, serialize=False)),
                ("patient_id", models.PositiveIntegerField(db_index=True)),
                ("source", models.CharField(max_length=100)),
                ("metric", models.CharField(blank=True, max_length=100)),
                ("timestamp", models.DateTimeField()),
                ("payload", models.JSONField()),
                ("failure_reason", models.TextField()),
                ("retry_count", models.PositiveIntegerField(default=0)),
                ("retry_status", models.CharField(default="pending_retry", max_length=50)),
                ("last_attempt_at", models.DateTimeField(blank=True, null=True)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
            ],
            options={"db_table": "failed_ingestion_events", "ordering": ["-created_at"]},
        ),
    ]
