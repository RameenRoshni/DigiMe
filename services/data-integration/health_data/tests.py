import json

from django.test import TestCase

from .models import (
    CareCirclePermission,
    ClinicalContextEvent,
    ConsentState,
    FailedIngestionEvent,
    NormalizedHealthData,
    PatientDataSource,
    RawIncomingRecord,
)


class HealthDataApiTests(TestCase):
    def test_post_stores_raw_payload_and_normalized_metric_rows(self):
        response = self.client.post(
            "/api/health-data/",
            data=json.dumps(
                {
                    "patientId": 1,
                    "syncedAt": "2026-11-17T04:00:00Z",
                    "readings": [
                        {
                            "metricType": "steps",
                            "value": 1250,
                            "unit": "count",
                            "recordedAt": "2026-11-17T03:59:00Z",
                            "source": "health_connect",
                        },
                        {
                            "metricType": "heart_rate",
                            "value": 70,
                            "unit": "bpm",
                            "recordedAt": "2026-11-17T03:58:00Z",
                            "source": "health_connect",
                        },
                        {
                            "metricType": "heart_rate",
                            "value": 74,
                            "unit": "bpm",
                            "recordedAt": "2026-11-17T03:59:00Z",
                            "source": "health_connect",
                        },
                        {
                            "metricType": "sleep",
                            "value": 32.5,
                            "unit": "minutes",
                            "recordedAt": "2026-11-17T03:57:00Z",
                            "source": "health_connect",
                        },
                        {
                            "metricType": "sleep",
                            "value": 27.5,
                            "unit": "minutes",
                            "recordedAt": "2026-11-17T03:59:00Z",
                            "source": "health_connect",
                        }
                    ],
                }
            ),
            content_type="application/json",
            HTTP_IDEMPOTENCY_KEY="wearable-sync-1",
        )

        self.assertEqual(response.status_code, 201)
        result = response.json()
        self.assertEqual(result["patientId"], 1)
        self.assertEqual(result["normalizedCount"], 5)
        self.assertEqual(RawIncomingRecord.objects.count(), 1)
        self.assertEqual(PatientDataSource.objects.count(), 1)
        self.assertEqual(NormalizedHealthData.objects.count(), 5)
        self.assertEqual(
            set(
                NormalizedHealthData.objects.values_list("metric_code", flat=True)
            ),
            {"steps", "heart_rate", "sleep"},
        )
        heart_rates = NormalizedHealthData.objects.filter(
            metric_code="heart_rate"
        ).order_by("value_numeric")
        self.assertEqual(
            list(heart_rates.values_list("value_numeric", flat=True)),
            [70, 74],
        )
        self.assertEqual(
            RawIncomingRecord.objects.get().processing_status,
            "processed",
        )

    def test_requires_idempotency_key(self):
        response = self.client.post(
            "/api/health-data/",
            data=json.dumps(
                {
                    "patientId": 1,
                    "syncedAt": "2026-11-17T04:00:00Z",
                    "readings": [],
                }
            ),
            content_type="application/json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(RawIncomingRecord.objects.count(), 0)

    def test_idempotency_replay_returns_saved_result_without_duplicate_rows(self):
        payload = {
            "patientId": 1,
            "syncedAt": "2026-11-17T04:00:00Z",
            "readings": [
                {
                    "metricType": "heart_rate",
                    "value": 70,
                    "unit": "bpm",
                    "recordedAt": "2026-11-17T03:58:00Z",
                    "source": "health_connect",
                }
            ],
        }
        for _ in range(2):
            response = self.client.post(
                "/api/health-data/",
                data=json.dumps(payload),
                content_type="application/json",
                HTTP_IDEMPOTENCY_KEY="wearable-replay-1",
            )

        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.json()["duplicateRequest"])
        self.assertEqual(RawIncomingRecord.objects.count(), 1)
        self.assertEqual(NormalizedHealthData.objects.count(), 1)

    def test_source_record_id_prevents_duplicates_across_syncs(self):
        payload = {
            "patientId": 1,
            "syncedAt": "2026-11-17T04:00:00Z",
            "readings": [
                {
                    "metricType": "heart_rate",
                    "value": 70,
                    "unit": "bpm",
                    "recordedAt": "2026-11-17T03:58:00Z",
                    "source": "health_connect",
                    "sourceRecordId": "HeartRate:hc-record-7:0",
                }
            ],
        }
        responses = []
        for key in ("wearable-batch-a", "wearable-batch-b"):
            response = self.client.post(
                "/api/health-data/",
                data=json.dumps(payload),
                content_type="application/json",
                HTTP_IDEMPOTENCY_KEY=key,
            )
            self.assertIn(response.status_code, (200, 201))
            responses.append(response.json())

        self.assertEqual(RawIncomingRecord.objects.count(), 2)
        self.assertEqual(NormalizedHealthData.objects.count(), 1)
        self.assertEqual(responses[1]["normalizedCount"], 0)
        self.assertEqual(responses[1]["duplicateCount"], 1)

    def test_retrieves_wearable_and_historical_readings_with_pagination(self):
        response = self.client.post(
            "/api/health-data/",
            data=json.dumps(
                {
                    "patientId": 4,
                    "syncedAt": "2026-11-17T04:00:00Z",
                    "readings": [
                        {
                            "metricType": "steps",
                            "value": 300,
                            "unit": "count",
                            "recordedAt": "2026-11-17T03:59:00Z",
                            "source": "health_connect",
                            "sourceRecordId": "Steps:record-1",
                        },
                        {
                            "metricType": "steps",
                            "value": 400,
                            "unit": "count",
                            "recordedAt": "2026-11-17T04:00:00Z",
                            "source": "health_connect",
                            "sourceRecordId": "Steps:record-2",
                        },
                    ],
                }
            ),
            content_type="application/json",
            HTTP_IDEMPOTENCY_KEY="wearable-history-1",
        )
        self.assertEqual(response.status_code, 201)

        response = self.client.get(
            "/api/patients/4/wearable-readings/?limit=1"
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["count"], 2)
        self.assertEqual(len(response.json()["results"]), 1)
        self.assertEqual(response.json()["nextOffset"], 1)

        response = self.client.get("/api/patients/4/health-records/")
        self.assertEqual(response.json()["count"], 2)

    def test_rejects_non_integer_patient_id(self):
        response = self.client.post(
            "/api/health-data/",
            data=json.dumps(
                {
                    "patientId": "demo-user-001",
                    "syncedAt": "2026-11-17T04:00:00Z",
                    "readings": [],
                }
            ),
            content_type="application/json",
            HTTP_IDEMPOTENCY_KEY="wearable-invalid-1",
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(RawIncomingRecord.objects.count(), 0)
        self.assertEqual(NormalizedHealthData.objects.count(), 0)

    def test_rejects_mismatched_unit(self):
        response = self.client.post(
            "/api/health-data/",
            data=json.dumps(
                {
                    "patientId": 1,
                    "syncedAt": "2026-11-17T04:00:00Z",
                    "readings": [
                        {
                            "metricType": "steps",
                            "value": 1250,
                            "unit": "bpm",
                            "recordedAt": "2026-11-17T03:59:00Z",
                            "source": "health_connect",
                        }
                    ],
                }
            ),
            content_type="application/json",
            HTTP_IDEMPOTENCY_KEY="wearable-unit-invalid-1",
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(
            RawIncomingRecord.objects.get().processing_status,
            "failed",
        )
        self.assertEqual(NormalizedHealthData.objects.count(), 0)


class ManualHealthReadingApiTests(TestCase):
    def test_post_stores_raw_record_and_normalized_metrics(self):
        response = self.client.post(
            "/api/manual-readings/",
            data=json.dumps(
                {
                    "patientId": 1,
                    "recordedAt": "2026-11-20T05:00:00Z",
                    "readings": {
                        "steps": 5000,
                        "heartRate": 72,
                        "systolicBp": 120,
                        "diastolicBp": 80,
                        "bloodSugar": 100.5,
                        "oxygenSaturation": 98,
                        "sleepHours": 7.5,
                    },
                }
            ),
            content_type="application/json",
            HTTP_IDEMPOTENCY_KEY="manual-entry-1",
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.json()["normalizedCount"], 7)
        self.assertEqual(RawIncomingRecord.objects.count(), 1)
        raw_record = RawIncomingRecord.objects.get()
        self.assertEqual(raw_record.record_type, "manual_health_reading")
        self.assertEqual(raw_record.payload["readings"]["sleepHours"], 7.5)
        self.assertEqual(NormalizedHealthData.objects.count(), 7)
        normalized = {
            row.metric_code: (row.value_numeric, row.unit, row.data_type)
            for row in NormalizedHealthData.objects.all()
        }
        self.assertEqual(normalized["steps"], (5000, "count", "activity"))
        self.assertEqual(normalized["heart_rate"], (72, "bpm", "vital"))
        self.assertEqual(
            normalized["systolic_blood_pressure"], (120, "mmHg", "vital")
        )
        self.assertEqual(
            normalized["diastolic_blood_pressure"], (80, "mmHg", "vital")
        )
        self.assertEqual(normalized["blood_glucose"], (100.5, "mg/dL", "vital"))
        self.assertEqual(normalized["spo2"], (98, "%", "vital"))
        self.assertEqual(normalized["sleep"], (450, "minutes", "sleep"))
        self.assertEqual(
            set(
                NormalizedHealthData.objects.values_list(
                    "raw_record_id", flat=True
                )
            ),
            {raw_record.raw_record_id},
        )
        self.assertEqual(
            set(
                PatientDataSource.objects.values_list("source_name", flat=True)
            ),
            {"manual_entry"},
        )
        response = self.client.get("/api/patients/1/manual-readings/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["count"], 7)
        self.assertEqual(
            self.client.get("/api/patients/1/wearable-readings/").json()[
                "count"
            ],
            0,
        )
        sync_status = self.client.get("/api/patients/1/sync-status/").json()
        self.assertEqual(sync_status["sources"][0]["lastSyncStatus"], "succeeded")

    def test_requires_both_blood_pressure_values(self):
        response = self.client.post(
            "/api/manual-readings/",
            data=json.dumps(
                {
                    "patientId": 1,
                    "recordedAt": "2026-11-20T05:00:00Z",
                    "readings": {"systolicBp": 120},
                }
            ),
            content_type="application/json",
            HTTP_IDEMPOTENCY_KEY="manual-bp-invalid-1",
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(
            RawIncomingRecord.objects.get().processing_status,
            "failed",
        )
        self.assertEqual(NormalizedHealthData.objects.count(), 0)

    def test_rejects_fractional_steps(self):
        response = self.client.post(
            "/api/manual-readings/",
            data=json.dumps(
                {
                    "patientId": 1,
                    "recordedAt": "2026-11-20T05:00:00Z",
                    "readings": {"steps": 10.5},
                }
            ),
            content_type="application/json",
            HTTP_IDEMPOTENCY_KEY="manual-steps-invalid-1",
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(
            RawIncomingRecord.objects.get().processing_status,
            "failed",
        )
        self.assertEqual(NormalizedHealthData.objects.count(), 0)

    def test_rejects_spo2_above_100(self):
        response = self.client.post(
            "/api/manual-readings/",
            data=json.dumps(
                {
                    "patientId": 1,
                    "recordedAt": "2026-11-20T05:00:00Z",
                    "readings": {"oxygenSaturation": 101},
                }
            ),
            content_type="application/json",
            HTTP_IDEMPOTENCY_KEY="manual-spo2-invalid-1",
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(
            RawIncomingRecord.objects.get().processing_status,
            "failed",
        )
        self.assertEqual(NormalizedHealthData.objects.count(), 0)


class HealthNoteApiTests(TestCase):
    def test_post_stores_trimmed_note_for_patient(self):
        response = self.client.post(
            "/api/health-notes/",
            data=json.dumps(
                {"patientId": 1, "note": "  Felt tired after exercise.  "}
            ),
            content_type="application/json",
            HTTP_IDEMPOTENCY_KEY="patient-note-1",
        )

        self.assertEqual(response.status_code, 201)
        saved = ClinicalContextEvent.objects.get()
        self.assertEqual(saved.patient_id, 1)
        self.assertEqual(saved.event_type, "patient_note")
        self.assertEqual(saved.event_data, {"note": "Felt tired after exercise."})
        self.assertEqual(response.json()["contextEventId"], saved.context_event_id)
        self.assertEqual(
            RawIncomingRecord.objects.get().record_type,
            "patient_note",
        )
        response = self.client.get("/api/patients/1/notes/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.json()["results"][0]["eventData"]["note"],
            "Felt tired after exercise.",
        )
        response = self.client.get("/api/patients/1/clinical-context/")
        self.assertEqual(response.json()["count"], 1)

    def test_rejects_empty_note(self):
        response = self.client.post(
            "/api/health-notes/",
            data=json.dumps({"patientId": 1, "note": "   "}),
            content_type="application/json",
            HTTP_IDEMPOTENCY_KEY="patient-note-invalid-1",
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(ClinicalContextEvent.objects.count(), 0)
        self.assertEqual(
            RawIncomingRecord.objects.get().processing_status,
            "failed",
        )
        sync_status = self.client.get("/api/patients/1/sync-status/").json()
        self.assertEqual(sync_status["sources"][0]["lastSyncStatus"], "failed")
        self.assertTrue(sync_status["sources"][0]["lastSyncError"])


class HealthIntegrationRequirementTests(TestCase):
    def setUp(self):
        ConsentState.objects.create(patient_id=1, active=True)

    def test_member_cannot_submit_for_another_patient(self):
        response = self.client.post(
            "/observations/wearable/batch",
            data=json.dumps({
                "patient_id": 2,
                "observations": [{
                    "metric": "heart_rate",
                    "value": 70,
                    "unit": "bpm",
                    "timestamp": "2026-11-28T10:00:00Z",
                    "timezone": "UTC",
                    "source": "health_connect",
                }],
            }),
            content_type="application/json",
            HTTP_X_USER_ID="1",
            HTTP_X_USER_ROLES="member",
        )
        self.assertEqual(response.status_code, 403)
        self.assertEqual(NormalizedHealthData.objects.count(), 0)

    def test_consent_rejection_does_not_persist(self):
        ConsentState.objects.filter(patient_id=1).update(active=False)
        response = self.client.post(
            "/observations/check-in",
            data=json.dumps({
                "patient_id": 1,
                "timestamp": "2026-11-28T10:00:00Z",
                "timezone": "UTC",
                "source": "manual",
                "mood": "good",
            }),
            content_type="application/json",
            HTTP_X_USER_ID="1",
            HTTP_X_USER_ROLES="member",
        )
        self.assertEqual(response.status_code, 403)
        self.assertEqual(RawIncomingRecord.objects.count(), 0)

    def test_suspect_value_and_quality_score_are_stored(self):
        response = self.client.post(
            "/observations/wearable/batch",
            data=json.dumps({
                "patient_id": 1,
                "observations": [{
                    "metric": "resting_heart_rate",
                    "value": 135,
                    "unit": "bpm",
                    "timestamp": "2026-11-28T10:00:00Z",
                    "timezone": "UTC",
                    "source": "health_connect",
                }],
            }),
            content_type="application/json",
            HTTP_X_USER_ID="1",
            HTTP_X_USER_ROLES="member",
        )
        self.assertEqual(response.status_code, 201, response.json())
        row = NormalizedHealthData.objects.get()
        self.assertEqual(row.quality_status, "suspect")
        self.assertGreaterEqual(float(row.confidence_score), 0.0)
        self.assertLessEqual(float(row.confidence_score), 1.0)

    def test_clinical_context_tags_entered_by_role(self):
        response = self.client.post(
            "/observations/clinical-context",
            data=json.dumps({
                "patient_id": 1,
                "event_type": "conditions",
                "timestamp": "2026-11-28T10:00:00Z",
                "conditions": ["hypertension"],
            }),
            content_type="application/json",
            HTTP_X_USER_ID="doctor-7",
            HTTP_X_USER_ROLES="doctor",
        )
        self.assertEqual(response.status_code, 403)

        CareCirclePermission.objects.create(
            patient_id=1,
            subject_id="doctor-7",
            permission="submit_observation",
            active=True,
        )
        response = self.client.post(
            "/observations/clinical-context",
            data=json.dumps({
                "patient_id": 1,
                "event_type": "conditions",
                "timestamp": "2026-11-28T10:00:00Z",
                "conditions": ["hypertension"],
            }),
            content_type="application/json",
            HTTP_X_USER_ID="doctor-7",
            HTTP_X_USER_ROLES="doctor",
        )
        self.assertEqual(response.status_code, 201, response.json())
        event = ClinicalContextEvent.objects.get()
        self.assertEqual(event.event_data["entered_by_id"], "doctor-7")
        self.assertEqual(event.event_data["entered_by_role"], "doctor")

    def test_duplicate_observations_are_suppressed(self):
        payload = {
            "patient_id": 1,
            "observations": [{
                "metric": "heart_rate",
                "value": 72,
                "unit": "bpm",
                "timestamp": "2026-11-28T10:00:00Z",
                "timezone": "UTC",
                "source": "health_connect",
                "external_record_id": "hr-1",
            }],
        }
        headers = {
            "HTTP_X_USER_ID": "1",
            "HTTP_X_USER_ROLES": "member",
            "HTTP_IDEMPOTENCY_KEY": "duplicate-health-1",
        }
        first = self.client.post("/observations/wearable/batch", data=json.dumps(payload),
                                 content_type="application/json", **headers)
        second = self.client.post("/observations/wearable/batch", data=json.dumps(payload),
                                  content_type="application/json", **headers)
        self.assertIn(first.status_code, (200, 201))
        self.assertEqual(second.status_code, 200)
        self.assertEqual(NormalizedHealthData.objects.count(), 1)
