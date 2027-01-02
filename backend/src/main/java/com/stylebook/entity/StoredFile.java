package com.stylebook.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

/**
 * A copy of an uploaded image kept in the database.
 *
 * <p>Uploads are written to the uploads folder and served from there. On a free cloud host that
 * folder is wiped whenever the server restarts, so every upload is also saved here, and
 * {@link com.stylebook.config.UploadRestorer} puts any missing files back at startup.
 */
@Entity
@Table(name = "stored_files")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class StoredFile {

    /** The file name in the uploads folder, for example "3f2c...e1.jpg". */
    @Id
    @Column(length = 100)
    private String name;

    @Column(nullable = false, length = 50)
    private String contentType;

    /** Uploads are capped at 10 MB, so 20 MB leaves room. */
    @Column(nullable = false, length = 20_000_000)
    private byte[] data;

    @CreationTimestamp
    private LocalDateTime createdAt;
}
