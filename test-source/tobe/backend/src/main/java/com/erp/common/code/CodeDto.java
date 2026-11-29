package com.erp.common.code;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "공통코드")
public record CodeDto(
        @Schema(example = "PM002") String groupCd,
        @Schema(example = "10") String code,
        @Schema(example = "가동") String codeNm,
        @Schema(example = "1") int sortOrd) {
}
