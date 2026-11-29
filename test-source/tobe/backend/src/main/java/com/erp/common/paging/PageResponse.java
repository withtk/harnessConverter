package com.erp.common.paging;

import java.util.List;

/** 목록 + 총건수. AS-IS PageList(rows, totalCount, pageNo, pageSize) 에 대응 */
public record PageResponse<T>(List<T> content, long total, int page, int size) {

    public static <T> PageResponse<T> of(List<T> content, long total, PageQuery q) {
        return new PageResponse<>(content, total, q.getPage(), q.getSize());
    }

    public int totalPages() {
        return size == 0 ? 0 : (int) Math.ceil((double) total / size);
    }
}
