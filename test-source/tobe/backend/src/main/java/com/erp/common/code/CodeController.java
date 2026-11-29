package com.erp.common.code;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.erp.common.api.ApiResponse;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;

/**
 * 공통코드 조회. AS-IS &lt;erp:codeSelect group="PM001"/&gt; 커스텀 태그를 대신한다 — 화면이 이 API 로 셀렉트박스를 그린다.
 */
@Tag(name = "공통코드")
@RestController
@RequestMapping("/api/common/codes")
@RequiredArgsConstructor
public class CodeController {

    private final CodeService codeService;

    @Operation(summary = "코드 그룹별 목록", description = "PM001 설비유형 · PM002 설비상태 · PM003 작업지시상태 · PM004 작업구분")
    @GetMapping("/{groupCd}")
    public ApiResponse<List<CodeDto>> codes(@PathVariable String groupCd) {
        return ApiResponse.ok(codeService.getCodes(groupCd));
    }
}
