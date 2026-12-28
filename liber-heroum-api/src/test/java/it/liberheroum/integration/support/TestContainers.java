package it.liberheroum.integration.support;

import io.minio.BucketExistsArgs;
import io.minio.MakeBucketArgs;
import io.minio.MinioClient;
import java.time.Duration;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.wait.strategy.Wait;
import org.testcontainers.lifecycle.Startables;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.utility.DockerImageName;

public final class TestContainers {

    public static final String BUCKET = "diary-documents";
    public static final String STORAGE_ACCESS_KEY = "admin";
    public static final String STORAGE_SECRET_KEY = "secret";

    public static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer(DockerImageName.parse("postgres:16"));

    public static final GenericContainer<?> SEAWEEDFS = new GenericContainer<>(DockerImageName.parse("chrislusf/seaweedfs:4.48"))
            .withEnv("AWS_ACCESS_KEY_ID", STORAGE_ACCESS_KEY)
            .withEnv("AWS_SECRET_ACCESS_KEY", STORAGE_SECRET_KEY)
            .withEnv("S3_BUCKET", BUCKET)
            .withExposedPorts(8333)
            .waitingFor(Wait.forListeningPort())
            .withStartupTimeout(Duration.ofMinutes(2));

    public static final SupabaseStub SUPABASE = new SupabaseStub();

    static {
        Startables.deepStart(POSTGRES, SEAWEEDFS).join();
        createBucket();
    }

    private TestContainers() {
    }

    public static String storageEndpoint() {
        return "http://" + SEAWEEDFS.getHost() + ":" + SEAWEEDFS.getMappedPort(8333);
    }

    private static void createBucket() {
        MinioClient client = MinioClient.builder()
                .endpoint(storageEndpoint())
                .credentials(STORAGE_ACCESS_KEY, STORAGE_SECRET_KEY)
                .region("us-east-1")
                .build();
        Exception last = null;
        for (int attempt = 0; attempt < 60; attempt++) {
            try {
                if (!client.bucketExists(BucketExistsArgs.builder().bucket(BUCKET).build())) {
                    client.makeBucket(MakeBucketArgs.builder().bucket(BUCKET).build());
                }
                return;
            } catch (Exception e) {
                last = e;
                sleepOneSecond();
            }
        }
        throw new IllegalStateException("The storage bucket " + BUCKET + " is not available", last);
    }

    private static void sleepOneSecond() {
        try {
            Thread.sleep(Duration.ofSeconds(1));
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(e);
        }
    }
}
