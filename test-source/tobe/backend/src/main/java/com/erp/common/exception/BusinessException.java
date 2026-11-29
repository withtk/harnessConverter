package com.erp.common.exception;

import lombok.Getter;

/**
 * 업무 오류. AS-IS ErpException("PM.E002") + MessageUtil 에 대응 — 코드와 메시지를 함께 던진다.
 */
@Getter
public class BusinessException extends RuntimeException {

    private final String code;

    public BusinessException(String code, String message) {
        super(message);
        this.code = code;
    }
}
