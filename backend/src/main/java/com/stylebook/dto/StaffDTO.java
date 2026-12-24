package com.stylebook.dto;

import com.stylebook.entity.Staff;
import jakarta.validation.constraints.*;
import lombok.Data;

public class StaffDTO {

    @Data
    public static class StaffResponse {
        private String id;
        private String name;
        private String specialty;

        public static StaffResponse from(Staff staff) {
            StaffResponse response = new StaffResponse();
            response.setId(staff.getId().toString());
            response.setName(staff.getName());
            response.setSpecialty(staff.getSpecialty());
            return response;
        }
    }

    @Data
    public static class SaveStaffRequest {
        @NotBlank(message = "Please enter the stylist's name")
        @Size(max = 50, message = "Name can be at most 50 characters")
        private String name;
        @Size(max = 80, message = "Specialty can be at most 80 characters")
        private String specialty;
    }
}
