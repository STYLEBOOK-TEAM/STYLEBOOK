package com.stylebook.repository;

import com.stylebook.entity.Shop;
import com.stylebook.entity.Staff;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface StaffRepository extends JpaRepository<Staff, UUID> {

    List<Staff> findByShopAndActiveTrueOrderByNameAsc(Shop shop);

    List<Staff> findByShop(Shop shop);
}
