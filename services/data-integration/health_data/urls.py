from django.urls import path

from .views import (
    clinical_context,
    health_data,
    health,
    health_note,
    historical_health_records,
    manual_health_reading,
    manual_readings,
    patient_notes,
    sync_status,
    wearable_readings,
    observations_check_in,
    observations_wearable_batch,
    observations_clinical_context,
    _read_observations,
    openapi,
    profile_event,
)


urlpatterns = [
    path("observations/check-in", observations_check_in, name="observations-check-in"),
    path("observations/wearable/batch", observations_wearable_batch, name="observations-wearable-batch"),
    path("observations/clinical-context", observations_clinical_context, name="observations-clinical-context"),
    path("observations", _read_observations, name="observations"),
    path("health", health, name="health"),
    path("openapi.json", openapi, name="openapi"),
    path("api/profile-events/", profile_event, name="profile-events"),
    path("api/health-data/", health_data, name="health-data"),
    path(
        "api/manual-readings/",
        manual_health_reading,
        name="manual-health-reading",
    ),
    path("api/health-notes/", health_note, name="health-note"),
    path(
        "api/patients/<int:patient_id>/wearable-readings/",
        wearable_readings,
        name="wearable-readings",
    ),
    path(
        "api/patients/<int:patient_id>/manual-readings/",
        manual_readings,
        name="manual-readings",
    ),
    path(
        "api/patients/<int:patient_id>/health-records/",
        historical_health_records,
        name="historical-health-records",
    ),
    path(
        "api/patients/<int:patient_id>/notes/",
        patient_notes,
        name="patient-notes",
    ),
    path(
        "api/patients/<int:patient_id>/clinical-context/",
        clinical_context,
        name="clinical-context",
    ),
    path(
        "api/patients/<int:patient_id>/sync-status/",
        sync_status,
        name="sync-status",
    ),
]
