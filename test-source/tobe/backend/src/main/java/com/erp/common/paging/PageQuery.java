package com.erp.common.paging;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * 목록 조회 공통 파라미터. AS-IS BaseDao.queryForPage 의 pageNo/pageSize(기본 15) 에 대응.
 * 검색 조건 DTO 가 이 클래스를 상속하고, Mapper XML 에서 OFFSET #{offset} ROWS FETCH NEXT #{size} ROWS ONLY 로 쓴다.
 */
@Getter
@Setter
public class PageQuery {

    @Schema(description = "페이지 번호 (1부터)", example = "1")
    private int page = 1;

    @Schema(description = "페이지 크기", example = "15")
    private int size = 15;

    @Schema(hidden = true)
    public int getOffset() {
        return (Math.max(page, 1) - 1) * size;
    }
}
