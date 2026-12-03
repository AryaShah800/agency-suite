package com.freelancesuite.exception;

/** A record that does not exist, or exists in another tenant and must look the same: mapped to HTTP 404. */
public class ResourceNotFoundException extends RuntimeException {
    public ResourceNotFoundException(String message) {
        super(message);
    }
}
