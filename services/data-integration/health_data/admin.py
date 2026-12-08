from django.contrib import admin

from .models import (
    ClinicalContextEvent,
    NormalizedHealthData,
    PatientDataSource,
    RawIncomingRecord,
)

@admin.register(PatientDataSource)
class PatientDataSourceAdmin(admin.ModelAdmin):
    list_display = ("data_source_id", "patient_id", "source_name", "status")
    search_fields = ("patient_id", "source_name")


@admin.register(RawIncomingRecord)
class RawIncomingRecordAdmin(admin.ModelAdmin):
    list_display = (
        "raw_record_id",
        "patient_id",
        "record_type",
        "received_at",
        "processing_status",
    )
    list_filter = ("processing_status", "record_type")
    search_fields = ("patient_id",)


@admin.register(ClinicalContextEvent)
class ClinicalContextEventAdmin(admin.ModelAdmin):
    list_display = ("context_event_id", "patient_id", "event_type", "event_time")
    list_filter = ("event_type",)
    search_fields = ("patient_id",)


@admin.register(NormalizedHealthData)
class NormalizedHealthDataAdmin(admin.ModelAdmin):
    list_display = (
        "normalized_data_id",
        "patient_id",
        "data_type",
        "metric_code",
        "value_numeric",
        "unit",
        "observed_at",
    )
    list_filter = ("data_type", "metric_code", "quality_status")
    search_fields = ("patient_id", "metric_code")
