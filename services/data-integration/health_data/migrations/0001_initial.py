from django.db import migrations, models


class Migration(migrations.Migration):

    initial = True

    dependencies = [
    ]

    operations = [
        migrations.CreateModel(
            name='HealthReading',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('steps', models.BigIntegerField(blank=True, null=True)),
                ('heart_rate', models.FloatField(blank=True, null=True)),
                ('sleep_duration', models.BigIntegerField(blank=True, null=True)),
                ('recorded_at', models.DateTimeField()),
                ('created_at', models.DateTimeField(auto_now_add=True, blank=True, null=True)),
            ],
            options={
                'ordering': ['-recorded_at'],
                'db_table': 'health_readings',
            },
        ),
    ]
