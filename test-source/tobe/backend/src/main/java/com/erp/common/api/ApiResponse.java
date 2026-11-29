package com.erp.common.api;

import com.fasterxml.jackson.annotation.JsonInclude;

/**
 * 모든 API 의 응답 껍데기.
 * AS-IS ajax 응답 {_status, _msg, ...} 에 대응: success ↔ _status, message ↔ _msg.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record ApiResponse<T>(boolean success, T data, String code, String message) {

    public static <T> ApiResponse<T> ok(T data) {
        return new ApiResponse<>(true, data, null, null);
    }

    public static <T> ApiResponse<T> ok(T data, String message) {
        return new ApiResponse<>(true, data, null, message);
    }

    public static <T> ApiResponse<T> fail(String code, String message) {
        return new ApiResponse<>(false, null, code, message);
    }
}
