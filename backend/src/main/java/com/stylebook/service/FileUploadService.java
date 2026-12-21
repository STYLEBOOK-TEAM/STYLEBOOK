package com.stylebook.service;

import com.stylebook.entity.StoredFile;
import com.stylebook.repository.StoredFileRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class FileUploadService {

    private final StoredFileRepository storedFileRepository;

    @Value("${stylebook.upload.dir}")
    private String uploadDir;

    @Value("${stylebook.app.base-url}")
    private String baseUrl;

    /**
     * Saves an uploaded image and returns its public URL.
     *
     * <p>The file is checked by its first bytes (its "magic number"), not by the name the
     * client gave it, and the stored extension is chosen here from what the file really is.
     * Before, any file type was accepted with the client's own extension, so a logged-in
     * user could upload an .html or .svg file and have it served from this domain.
     */
    public String uploadFile(MultipartFile file) throws IOException {
        if (file == null || file.isEmpty()) {
            throw new RuntimeException("No file was uploaded");
        }

        byte[] header = new byte[12];
        int read;
        try (InputStream in = file.getInputStream()) {
            read = in.readNBytes(header, 0, header.length);
        }

        String extension = detectImageExtension(header, read);
        if (extension == null) {
            throw new RuntimeException("Only JPEG, PNG, GIF or WebP images are allowed");
        }

        Path uploadPath = Paths.get(uploadDir);
        Files.createDirectories(uploadPath);

        String filename = UUID.randomUUID() + extension;
        byte[] bytes = file.getBytes();
        Files.write(uploadPath.resolve(filename), bytes);

        // Keep a copy in the database too, so the image survives a server restart that wipes
        // the uploads folder (UploadRestorer writes it back at startup).
        storedFileRepository.save(StoredFile.builder()
                .name(filename)
                .contentType(contentTypeFor(extension))
                .data(bytes)
                .build());

        return baseUrl + "/uploads/" + filename;
    }

    public void deleteFile(String fileUrl) {
        try {
            String filename = fileUrl.substring(fileUrl.lastIndexOf("/") + 1);
            Path filePath = Paths.get(uploadDir).resolve(filename);
            Files.deleteIfExists(filePath);
            if (storedFileRepository.existsById(filename)) {
                storedFileRepository.deleteById(filename);
            }
        } catch (IOException e) {
            // Log but don't fail
        }
    }

    private static String contentTypeFor(String extension) {
        return switch (extension) {
            case ".png" -> "image/png";
            case ".gif" -> "image/gif";
            case ".webp" -> "image/webp";
            default -> "image/jpeg";
        };
    }

    private String detectImageExtension(byte[] b, int len) {
        // JPEG: FF D8 FF
        if (len >= 3 && (b[0] & 0xFF) == 0xFF && (b[1] & 0xFF) == 0xD8 && (b[2] & 0xFF) == 0xFF) {
            return ".jpg";
        }
        // PNG: 89 'P' 'N' 'G' 0D 0A 1A 0A
        if (len >= 8 && (b[0] & 0xFF) == 0x89 && b[1] == 'P' && b[2] == 'N' && b[3] == 'G'
                && b[4] == 0x0D && b[5] == 0x0A && b[6] == 0x1A && b[7] == 0x0A) {
            return ".png";
        }
        // GIF: "GIF87a" or "GIF89a"
        if (len >= 6 && b[0] == 'G' && b[1] == 'I' && b[2] == 'F' && b[3] == '8'
                && (b[4] == '7' || b[4] == '9') && b[5] == 'a') {
            return ".gif";
        }
        // WebP: "RIFF" .... "WEBP"
        if (len >= 12 && b[0] == 'R' && b[1] == 'I' && b[2] == 'F' && b[3] == 'F'
                && b[8] == 'W' && b[9] == 'E' && b[10] == 'B' && b[11] == 'P') {
            return ".webp";
        }
        return null;
    }
}
