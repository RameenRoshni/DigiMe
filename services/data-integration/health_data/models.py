from django.db import models


class HealthReading(models.Model):
    patient_id = models.CharField(
        max_length=100,
        null=True,
        blank=True,
        db_index=True,
    )
    steps = models.BigIntegerField(null=True, blank=True)
    heart_rate = models.FloatField(null=True, blank=True)
    sleep_duration = models.BigIntegerField(null=True, blank=True)
    recorded_at = models.DateTimeField()
    created_at = models.DateTimeField(null=True, blank=True, auto_now_add=True)

    class Meta:
        ordering = ["-recorded_at"]
        db_table = "health_readings"

    def __str__(self):
        return f"{self.patient_id}: {self.recorded_at}"


class PatientDataSource(models.Model):
    data_source_id = models.AutoField(primary_key=True)
    patient_id = models.PositiveIntegerField(db_index=True)
    source_name = models.CharField(max_length=100)
    source_type = models.CharField(max_length=100)
    protocol = models.CharField(max_length=50)
    status = models.CharField(max_length=50)
    last_data_received_at = models.DateTimeField(null=True, blank=True)
    last_sync_at = models.DateTimeField(null=True, blank=True)
    last_sync_status = models.CharField(max_length=20, default="never")
    last_sync_error = models.TextField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "patient_data_sources"

    def __str__(self):
        return f"{self.source_name} for patient {self.patient_id}"


class RawIncomingRecord(models.Model):
    raw_record_id = models.AutoField(primary_key=True)
    patient_id = models.PositiveIntegerField(db_index=True)
    source_system = models.ForeignKey(
        PatientDataSource,
        db_column="source_system_id",
        related_name="raw_records",
        on_delete=models.PROTECT,
    )
    record_type = models.CharField(max_length=100)
    payload = models.JSONField()
    received_at = models.DateTimeField()
    processing_status = models.CharField(max_length=50)
    processing_error = models.TextField(null=True, blank=True)
    idempotency_key = models.CharField(max_length=128, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "raw_incoming_records"
        ordering = ["-received_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["patient_id", "idempotency_key"],
                condition=models.Q(idempotency_key__isnull=False),
                name="uniq_raw_patient_idem",
            ),
        ]


class ClinicalContextEvent(models.Model):
    context_event_id = models.AutoField(primary_key=True)
    patient_id = models.PositiveIntegerField(db_index=True)
    event_type = models.CharField(max_length=100)
    event_time = models.DateTimeField()
    effective_from = models.DateTimeField()
    effective_until = models.DateTimeField()
    event_data = models.JSONField()
    twin_relevance = models.CharField(max_length=100)
    published_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    raw_record = models.ForeignKey(
        RawIncomingRecord,
        db_column="raw_record_id",
        related_name="context_events",
        on_delete=models.PROTECT,
    )
    source_system = models.ForeignKey(
        PatientDataSource,
        db_column="source_system_id",
        related_name="context_events",
        on_delete=models.PROTECT,
    )

    class Meta:
        db_table = "clinical_context_events"
        ordering = ["-event_time"]


class NormalizedHealthData(models.Model):
    normalized_data_id = models.AutoField(primary_key=True)
    patient_id = models.PositiveIntegerField(db_index=True)
    data_type = models.CharField(max_length=100)
    metric_code = models.CharField(max_length=100)
    value_numeric = models.DecimalField(
        max_digits=16,
        decimal_places=4,
        null=True,
        blank=True,
    )
    value_text = models.CharField(max_length=500, null=True, blank=True)
    unit = models.CharField(max_length=50, null=True, blank=True)
    observed_at = models.DateTimeField()
    source_record_id = models.CharField(max_length=255, null=True, blank=True)
    source_system = models.ForeignKey(
        PatientDataSource,
        db_column="source_system_id",
        related_name="normalized_readings",
        on_delete=models.PROTECT,
    )
    quality_status = models.CharField(max_length=50)
    confidence_score = models.DecimalField(
        max_digits=6,
        decimal_places=4,
        null=True,
        blank=True,
    )
    twin_eligibility = models.BooleanField(default=False)
    context_data = models.JSONField(null=True, blank=True)
    published_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    raw_record = models.ForeignKey(
        RawIncomingRecord,
        db_column="raw_record_id",
        related_name="normalized_readings",
        on_delete=models.PROTECT,
    )
    timezone = models.CharField(max_length=100, null=True, blank=True)
    entered_by_id = models.CharField(max_length=100, null=True, blank=True)
    entered_by_role = models.CharField(max_length=50, null=True, blank=True)

    class Meta:
        db_table = "normalized_health_data"
        ordering = ["-observed_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["source_system", "source_record_id"],
                condition=models.Q(source_record_id__isnull=False),
                name="uniq_norm_source_record",
            ),
        ]

    def __str__(self):
        return f"{self.patient_id}: {self.metric_code} ({self.observed_at})"


class ConsentState(models.Model):
    patient_id = models.PositiveIntegerField(primary_key=True)
    active = models.BooleanField(default=False)
    consent_type = models.CharField(max_length=100, default="health_data")
    updated_at = models.DateTimeField(auto_now=True)
    event_id = models.CharField(max_length=255, blank=True)

    class Meta:
        db_table = "consent_states"


class CareCirclePermission(models.Model):
    patient_id = models.PositiveIntegerField(db_index=True)
    subject_id = models.CharField(max_length=100, db_index=True)
    permission = models.CharField(max_length=100)
    active = models.BooleanField(default=False)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "care_circle_permissions"
        constraints = [
            models.UniqueConstraint(
                fields=["patient_id", "subject_id", "permission"],
                name="uniq_care_permission",
            )
        ]


class FailedIngestionEvent(models.Model):
    failed_event_id = models.AutoField(primary_key=True)
    patient_id = models.PositiveIntegerField(db_index=True)
    source = models.CharField(max_length=100)
    metric = models.CharField(max_length=100, blank=True)
    timestamp = models.DateTimeField()
    payload = models.JSONField()
    failure_reason = models.TextField()
    retry_count = models.PositiveIntegerField(default=0)
    retry_status = models.CharField(max_length=50, default="pending_retry")
    last_attempt_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "failed_ingestion_events"
        ordering = ["-created_at"]
