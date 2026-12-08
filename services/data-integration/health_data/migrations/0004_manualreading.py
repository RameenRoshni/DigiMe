from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("health_data", "0003_patientdatasource_rawincomingrecord_and_more"),
    ]

    operations = [
        migrations.CreateModel(
            name="ManualReading",
            fields=[
                (
                    "manual_reading_id",
                    models.AutoField(primary_key=True, serialize=False),
                ),
                ("patient_id", models.PositiveIntegerField(db_index=True)),
                ("steps", models.PositiveBigIntegerField(blank=True, null=True)),
                (
                    "heart_rate",
                    models.DecimalField(
                        blank=True, decimal_places=2, max_digits=12, null=True
                    ),
                ),
                (
                    "systolic_bp",
                    models.DecimalField(
                        blank=True, decimal_places=2, max_digits=12, null=True
                    ),
                ),
                (
                    "diastolic_bp",
                    models.DecimalField(
                        blank=True, decimal_places=2, max_digits=12, null=True
                    ),
                ),
                (
                    "blood_sugar",
                    models.DecimalField(
                        blank=True, decimal_places=2, max_digits=12, null=True
                    ),
                ),
                ("blood_sugar_unit", models.CharField(default="mg/dL", max_length=10)),
                (
                    "sleep_hours",
                    models.DecimalField(
                        blank=True, decimal_places=2, max_digits=12, null=True
                    ),
                ),
                ("recorded_at", models.DateTimeField()),
                ("created_at", models.DateTimeField(auto_now_add=True)),
            ],
            options={
                "db_table": "manual_readings",
                "ordering": ["-recorded_at"],
            },
        ),
    ]
