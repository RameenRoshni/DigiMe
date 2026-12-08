import os
from django.utils.timezone import now


class MockEventBus:
    def publish(self, topic, payload, partition_key):
        if not partition_key:
            raise ValueError("A patient_id partition key is required.")
        return {"topic": topic, "partition_key": str(partition_key), "payload": payload}


class EventBusAdapter:
    def __init__(self):
        self.adapter = os.environ.get("EVENT_BUS_ADAPTER", "mock").lower()
        if self.adapter not in {"mock", "kafka"}:
            self.adapter = "mock"

    def publish(self, topic, payload, partition_key):
        if not partition_key:
            raise ValueError("A patient_id partition key is required.")
        if self.adapter == "kafka":
            try:
                from kafka import KafkaProducer
            except ImportError as error:
                raise RuntimeError("Kafka event bus requested but kafka-python is not installed.") from error
            producer = KafkaProducer(
                bootstrap_servers=os.environ.get("KAFKA_BOOTSTRAP_SERVERS", "localhost:9092"),
            )
            producer.send(
                topic,
                key=str(partition_key).encode("utf-8"),
                value=__import__("json").dumps(payload).encode("utf-8"),
            )
            producer.flush()
            producer.close()
        return MockEventBus().publish(topic, payload, partition_key)

    def connectivity_ok(self):
        if self.adapter == "mock":
            return True
        try:
            import kafka
            kafka.KafkaAdminClient(
                bootstrap_servers=os.environ.get("KAFKA_BOOTSTRAP_SERVERS", "localhost:9092"),
                request_timeout_ms=1000,
            )
            return True
        except Exception:
            return False
