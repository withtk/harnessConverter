package com.erp.sd.command;

import java.util.ArrayList;
import java.util.List;

import com.erp.fw.command.AbstractCommand;
import com.erp.fw.context.ErpContext;
import com.erp.fw.context.ErpException;
import com.erp.fw.data.DataMap;
import com.erp.fw.rfc.SapConnectionPool;
import com.sap.mw.jco.JCO;

/**
 * 출하 (메뉴 SD0301)
 * ※ 2008년 초기 개발분. BaseRfcDao 가 생기기 전이라 Command 에서 JCO 를 직접 다룬다.
 *   RETURN 체크, 로그, 날짜 변환이 전부 여기 하드코딩되어 있다. (손대면 출하 멈춤 — 2015 장애 이력)
 */
public class DeliveryCommand extends AbstractCommand {

    /** /sd/dlvList.do → /sd/dlv/dlvList.jsp : 출하 대상 수주(납품 미생성) + 생성된 납품 */
    public void dlvList(ErpContext ctx) throws Exception {
        DataMap param = ctx.getParam();
        String today = com.erp.fw.util.DateUtil.today().replaceAll("-", "");
        String dueDt = param.getString("dueDt").length() == 0 ? today : param.getString("dueDt").replaceAll("-", "");

        JCO.Client client = SapConnectionPool.getClient();
        try {
            JCO.Function fn = SapConnectionPool.createFunction("Z_SD_DELIVERY_DUE_LIST");
            fn.getImportParameterList().setValue(param.getString("plantCd"), "I_WERKS");
            fn.getImportParameterList().setValue(dueDt, "I_LDDAT");
            fn.getImportParameterList().setValue(param.getString("vstel"), "I_VSTEL"); // 출하지점
            fn.getImportParameterList().setValue(param.getString("kunnr"), "I_KUNNR");
            client.execute(fn);

            ctx.setResult("dueList", toList(fn.getTableParameterList().getTable("ET_DUE")));
            ctx.setResult("dlvList", toList(fn.getTableParameterList().getTable("ET_DLV")));
        } finally {
            JCO.releaseClient(client);
        }
        param.put("dueDt", dueDt.substring(0, 4) + "-" + dueDt.substring(4, 6) + "-" + dueDt.substring(6));
    }

    /**
     * /sd/dlvCreate.do (ajax) — 선택 수주 품목으로 납품 생성. 수주별로 BAPI 1회씩, 성공한 것만 커밋.
     * 결과: created[] = 납품번호, failed[] = "수주번호: 메시지"
     */
    public void dlvCreate(ErpContext ctx) throws Exception {
        DataMap param = ctx.getParam();
        String[] vbelns = param.getArray("chkVbeln");
        if (vbelns.length == 0) throw new ErpException("SD.E010");

        List created = new ArrayList();
        List failed = new ArrayList();
        JCO.Client client = SapConnectionPool.getClient();
        try {
            for (int i = 0; i < vbelns.length; i++) {
                JCO.Function fn = SapConnectionPool.createFunction("BAPI_OUTB_DELIVERY_CREATE_SLS");
                fn.getImportParameterList().setValue(param.getString("vstel"), "SHIP_POINT");
                fn.getImportParameterList().setValue(param.getString("dueDt").replaceAll("-", ""), "DUE_DATE");
                JCO.Table so = fn.getTableParameterList().getTable("SALES_ORDER_ITEMS");
                so.appendRow();
                so.setValue(lpad(vbelns[i], 10), "REF_DOC");
                client.execute(fn);

                String err = null;
                JCO.Table ret = fn.getTableParameterList().getTable("RETURN");
                for (int r = 0; r < ret.getNumRows(); r++) {
                    ret.setRow(r);
                    if ("E".equals(ret.getString("TYPE")) || "A".equals(ret.getString("TYPE"))) {
                        err = ret.getString("MESSAGE");
                        break;
                    }
                }
                if (err == null) {
                    JCO.Function commit = SapConnectionPool.createFunction("BAPI_TRANSACTION_COMMIT");
                    commit.getImportParameterList().setValue("X", "WAIT");
                    client.execute(commit);
                    created.add(fn.getExportParameterList().getString("DELIVERY"));
                } else {
                    client.execute(SapConnectionPool.createFunction("BAPI_TRANSACTION_ROLLBACK"));
                    failed.add(vbelns[i].replaceFirst("^0+", "") + ": " + err);
                }
                log.info("[DLV] " + vbelns[i] + " → " + (err == null ? "OK" : err));
            }
        } finally {
            JCO.releaseClient(client);
        }
        ctx.setResult("created", created);
        ctx.setResult("failed", failed);
    }

    /** /sd/pgiPost.do (ajax) — 출고 전기(PGI). 사내 Z RFC 가 WS_DELIVERY_UPDATE 를 감싼 것 (COMMIT 내부에서 함) */
    public void pgiPost(ErpContext ctx) throws Exception {
        DataMap param = ctx.getParam();
        JCO.Client client = SapConnectionPool.getClient();
        try {
            JCO.Function fn = SapConnectionPool.createFunction("Z_SD_PGI_POST");
            fn.getImportParameterList().setValue(lpad(param.getString("vbeln"), 10), "I_VBELN");
            fn.getImportParameterList().setValue(param.getString("wadat").replaceAll("-", ""), "I_WADAT_IST");
            fn.getImportParameterList().setValue(param.getString("loginUserId").toUpperCase(), "I_UNAME");
            client.execute(fn);
            String type = fn.getExportParameterList().getString("E_TYPE");
            if (!"S".equals(type)) {
                throw new ErpException("SD.E011", fn.getExportParameterList().getString("E_MESSAGE"));
            }
            ctx.setResult("mblnr", fn.getExportParameterList().getString("E_MBLNR"));
        } catch (JCO.AbapException e) {
            if ("LOCKED".equals(e.getKey())) throw new ErpException("SD.E012"); // 다른 사용자가 처리 중입니다
            throw e;
        } finally {
            JCO.releaseClient(client);
        }
        ctx.setMessage("SD.I011"); // 출고 처리되었습니다
    }

    /** /sd/pgiCancel.do (ajax) — 출고 취소 */
    public void pgiCancel(ErpContext ctx) throws Exception {
        DataMap param = ctx.getParam();
        JCO.Client client = SapConnectionPool.getClient();
        try {
            JCO.Function fn = SapConnectionPool.createFunction("Z_SD_PGI_CANCEL");
            fn.getImportParameterList().setValue(lpad(param.getString("vbeln"), 10), "I_VBELN");
            fn.getImportParameterList().setValue(param.getString("loginUserId").toUpperCase(), "I_UNAME");
            client.execute(fn);
            if (!"S".equals(fn.getExportParameterList().getString("E_TYPE"))) {
                throw new ErpException("SD.E013", fn.getExportParameterList().getString("E_MESSAGE"));
            }
        } finally {
            JCO.releaseClient(client);
        }
        ctx.setMessage("SD.I012");
    }

    private List toList(JCO.Table t) {
        List list = new ArrayList();
        for (int i = 0; i < t.getNumRows(); i++) {
            t.setRow(i);
            DataMap m = new DataMap();
            for (JCO.FieldIterator it = t.fields(); it.hasMoreElements();) {
                JCO.Field f = it.nextField();
                String v = f.getString().trim();
                // 날짜 필드는 여기서 바로 화면형으로 바꿔 버린다 (JSP 에서 변환 안 함)
                if (f.getType() == JCO.TYPE_DATE && v.length() == 8 && !"00000000".equals(v)) {
                    v = v.substring(0, 4) + "-" + v.substring(4, 6) + "-" + v.substring(6);
                } else if (f.getType() == JCO.TYPE_DATE) {
                    v = "";
                }
                m.put(f.getName(), v);
            }
            list.add(m);
        }
        return list;
    }

    private String lpad(String s, int len) {
        s = s.trim();
        while (s.length() < len) s = "0" + s;
        return s;
    }
}
