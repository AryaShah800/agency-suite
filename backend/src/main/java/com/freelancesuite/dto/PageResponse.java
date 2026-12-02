package com.freelancesuite.dto;

import org.springframework.data.domain.Page;

import java.util.List;
import java.util.function.Function;

/** A stable JSON shape for paged lists, independent of Spring Data's Page serialisation. */
public record PageResponse<T>(List<T> items, int page, int size, long totalElements, boolean hasNext) {

    public static final int DEFAULT_SIZE = 20;
    public static final int MAX_SIZE = 100;

    public static <E, T> PageResponse<T> of(Page<E> page, Function<E, T> mapper) {
        return new PageResponse<>(page.getContent().stream().map(mapper).toList(), page.getNumber(),
                page.getSize(), page.getTotalElements(), page.hasNext());
    }

    /** Clamps client-supplied paging so one request can never ask for an unbounded result. */
    public static int clampSize(Integer size) {
        return size == null ? DEFAULT_SIZE : Math.max(1, Math.min(MAX_SIZE, size));
    }
}
