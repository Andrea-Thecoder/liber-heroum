package it.liberheroum.unit.config;

import static org.assertj.core.api.Assertions.assertThat;

import io.minio.GetPresignedObjectUrlArgs;
import io.minio.Http;
import it.liberheroum.config.StorageConfig;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class StorageConfigTest {

    @ParameterizedTest
    @CsvSource({
            "false, https://storage.example.com/diary-documents/key",
            "true, https://diary-documents.storage.example.com/key"})
    void minioClient_addressStyle_putsTheBucketWhereTheStorageExpectsIt(boolean virtualHostStyle, String expected) throws Exception {
        StorageConfig config = new StorageConfig();
        config.setEndpoint("https://storage.example.com");
        config.setAccessKey("key");
        config.setSecretKey("secret");
        config.setRegion("auto");
        config.setVirtualHostStyle(virtualHostStyle);

        String url = config.minioClient().getPresignedObjectUrl(GetPresignedObjectUrlArgs.builder()
                .method(Http.Method.GET).bucket("diary-documents").object("key").build());

        assertThat(url).startsWith(expected + "?");
    }
}
