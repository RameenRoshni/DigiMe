from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("health_data", "0004_manualreading"),
    ]

    operations = [
        migrations.CreateModel(
            name="HealthNote",
            fields=[
                (
                    "note_id",
                    models.AutoField(primary_key=True, serialize=False),
                ),
                ("patient_id", models.PositiveIntegerField(db_index=True)),
                ("note_text", models.TextField()),
                ("created_at", models.DateTimeField(auto_now_add=True)),
            ],
            options={
                "db_table": "health_notes",
                "ordering": ["-created_at"],
            },
        ),
    ]
