package com.stylebook.config;

import com.stylebook.repository.StoredFileRepository;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;

/**
 * Puts uploaded images back into the uploads folder at startup.
 *
 * <p>Every upload is also saved in the database (see FileUploadService). When the server comes
 * back with an empty uploads folder, as a free cloud host does after a restart, the missing
 * files are written back from the database, so photos people uploaded keep working.
 * A failure here is logged and never stops the app from starting.
 */
@Component
@Order(0)
@RequiredArgsConstructor
public class UploadRestorer implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(UploadRestorer.class);

    private final StoredFileRepository storedFileRepository;

    @Value("${stylebook.upload.dir}")
    private String uploadDir;

    @Override
    public void run(String... args) {
        try {
            Path folder = Paths.get(uploadDir);
            Files.createDirectories(folder);
            int restored = 0;
            for (String name : storedFileRepository.findAllNames()) {
                Path target = folder.resolve(name).normalize();
                if (!target.startsWith(folder.normalize()) || Files.exists(target)) continue;
                var file = storedFileRepository.findById(name).orElse(null);
                if (file == null) continue;
                Files.write(target, file.getData());
                restored++;
            }
            if (restored > 0) {
                log.info("[Uploads] Restored {} uploaded image(s) from the database", restored);
            }
        } catch (Exception e) {
            log.warn("[Uploads] Could not restore uploaded images: {}", e.getMessage());
        }
    }
}
