package com.erp.hr.rfc;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import com.erp.fw.data.DataMap;
import com.erp.fw.rfc.RfcUtil;
import com.erp.fw.rfc.jco3.JCo3Executor;

/**
 * 근태 (SAP HR, 클라이언트 300) — JCo3Executor 사용. BaseRfcDao 를 상속하지 않는다.
 *   Z_HR_ATTEND_LIST       근태 신청 목록 (ET_LIST: REQNO, PERNR, ENAME, AWART 근태유형, AWART_TX, BEGDA, ENDDA, BEGUZ, ENDUZ, ABWTG 일수, STDAZ 시간, ZSTATUS, ZREASON)
 *   Z_HR_VACATION_BALANCE  연차 잔여 (E_QUOTA 발생, E_USED 사용, E_REMAIN 잔여)
 *   Z_HR_ATTEND_SAVE       신청/수정 (IS_REQ, 내부에서 결재 요청까지)  — COMMIT 은 Z_HR_COMMIT 로 따로
 *   Z_HR_ATTEND_CANCEL     취소 (승인 전만, 승인 후는 취소 신청서)
 *   Z_HR_COMMIT            HR 쪽 COMMIT WORK
 * 사번(PERNR)은 로그인 사용자 ID 와 다르다 → 세션 UserInfo.getEmpNo()
 */
public class AttendRfcDao {

    public List selectAttendList(DataMap param) throws Exception {
        Map imp = new HashMap();
        imp.put("I_PERNR", RfcUtil.alphaIn(param.getString("pernr"), 8));
        imp.put("I_ORGEH", param.getString("orgeh"));         // 팀장이면 부서 전체
        imp.put("I_BEGDA", RfcUtil.toSapDate(param.getString("fromDt")));
        imp.put("I_ENDDA", RfcUtil.toSapDate(param.getString("toDt")));
        imp.put("I_AWART", param.getString("awart"));
        DataMap out = JCo3Executor.execute("Z_HR_ATTEND_LIST", imp, null, new String[] { "ET_LIST" });
        return (List) out.get("ET_LIST");
    }

    public DataMap selectBalance(String pernr, String year) throws Exception {
        Map imp = new HashMap();
        imp.put("I_PERNR", RfcUtil.alphaIn(pernr, 8));
        imp.put("I_YEAR", year);
        return JCo3Executor.execute("Z_HR_VACATION_BALANCE", imp, null, null);
    }

    /** 저장 + 커밋을 한 stateful 세션에서. @return 신청번호 */
    public String saveAttend(DataMap param) throws Exception {
        Map req = new HashMap();
        req.put("REQNO", param.getString("reqno"));
        req.put("PERNR", RfcUtil.alphaIn(param.getString("pernr"), 8));
        req.put("AWART", param.getString("awart"));
        req.put("BEGDA", RfcUtil.toSapDate(param.getString("begda")));
        req.put("ENDDA", RfcUtil.toSapDate(param.getString("endda")));
        req.put("BEGUZ", param.getString("beguz").replaceAll(":", "") + "00");   // HHmm → HHmmss
        req.put("ENDUZ", param.getString("enduz").replaceAll(":", "") + "00");
        req.put("ZREASON", param.getString("reason"));
        req.put("ZDEST", param.getString("dest"));          // 출장지
        req.put("ZAPPROVER", RfcUtil.alphaIn(param.getString("approver"), 8));

        Map imp = new HashMap();
        imp.put("IS_REQ", req);
        imp.put("I_MODE", param.getString("reqno").length() == 0 ? "C" : "U");

        JCo3Executor.begin();
        try {
            DataMap out = JCo3Executor.execute("Z_HR_ATTEND_SAVE", imp, null, null);
            JCo3Executor.execute("Z_HR_COMMIT", new HashMap(), null, null);
            return out.getString("E_REQNO");
        } finally {
            JCo3Executor.end();
        }
    }

    public void cancelAttend(DataMap param) throws Exception {
        Map imp = new HashMap();
        imp.put("I_REQNO", param.getString("reqno"));
        imp.put("I_PERNR", RfcUtil.alphaIn(param.getString("pernr"), 8));
        JCo3Executor.begin();
        try {
            JCo3Executor.execute("Z_HR_ATTEND_CANCEL", imp, null, null);
            JCo3Executor.execute("Z_HR_COMMIT", new HashMap(), null, null);
        } finally {
            JCo3Executor.end();
        }
    }
}
