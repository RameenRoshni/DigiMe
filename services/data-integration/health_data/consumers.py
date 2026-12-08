from .models import CareCirclePermission, ConsentState


def handle_consent_updated(event):
    event = event if isinstance(event, dict) else {}
    patient_id = event.get("patient_id")
    if patient_id is None:
        return False
    ConsentState.objects.update_or_create(
        patient_id=int(patient_id),
        defaults={
            "active": bool(event.get("active", event.get("status") == "active")),
            "consent_type": event.get("consent_type", "health_data"),
            "event_id": str(event.get("event_id", "")),
        },
    )
    return True


def handle_permissions_updated(event):
    event = event if isinstance(event, dict) else {}
    patient_id = event.get("patient_id")
    subject_id = event.get("subject_id") or event.get("doctor_id") or event.get("care_circle_member_id")
    permission = event.get("permission", "submit_observation")
    if patient_id is None or subject_id is None:
        return False
    CareCirclePermission.objects.update_or_create(
        patient_id=int(patient_id),
        subject_id=str(subject_id),
        permission=str(permission),
        defaults={"active": bool(event.get("active", event.get("status") == "active"))},
    )
    return True


def handle_profile_event(topic, event):
    if topic == "profile.consent.updated":
        return handle_consent_updated(event)
    if topic == "care_circle.permissions.updated":
        return handle_permissions_updated(event)
    return False
