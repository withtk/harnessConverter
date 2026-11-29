package com.erp.fw.rfc;

import com.erp.fw.context.ErpException;

/**
 * RFC 호출 실패. code 는 MessageUtil 메시지 코드, sapMessage 는 SAP RETURN 의 MESSAGE 원문.
 * 화면에는 sapMessage 가 있으면 그걸 그대로 보여 준다 (ErpContext.writeError 가 getSapMessage 우선).
 */
public class RfcException extends ErpException {

    private String sapMessage;
    private String sapMsgId;
    private String sapMsgNo;

    public RfcException(String code, String sapMessage) {
        super(code);
        this.sapMessage = sapMessage;
    }

    public RfcException(String code, String sapMessage, String msgId, String msgNo) {
        this(code, sapMessage);
        this.sapMsgId = msgId;
        this.sapMsgNo = msgNo;
    }

    public String getSapMessage() { return sapMessage; }
    public String getSapMsgId() { return sapMsgId; }
    public String getSapMsgNo() { return sapMsgNo; }

    public String getMessage() {
        return getCode() + (sapMessage == null ? "" : " [" + sapMsgId + "/" + sapMsgNo + "] " + sapMessage);
    }
}
