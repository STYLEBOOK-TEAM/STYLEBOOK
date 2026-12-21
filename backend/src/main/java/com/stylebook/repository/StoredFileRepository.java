package com.stylebook.repository;

import com.stylebook.entity.StoredFile;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;

public interface StoredFileRepository extends JpaRepository<StoredFile, String> {

    /** Only the names, so startup doesn't load every image into memory at once. */
    @Query("select f.name from StoredFile f")
    List<String> findAllNames();
}
