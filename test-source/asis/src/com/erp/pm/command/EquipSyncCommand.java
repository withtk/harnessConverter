package com.erp.pm.command;

import java.util.List;

import com.erp.fw.command.AbstractCommand;
import com.erp.fw.context.ErpContext;
import com.erp.fw.data.DataMap;
import com.erp.fw.rfc.RfcUtil;
import com.erp.pm.dao.EquipmentDao;
import com.erp.pm.rfc.PmRfcDao;
import com.ibatis.sqlmap.client.SqlMapClient;

/**
 * SAP 설비 동기화 (메뉴 PM0301) — RFC 로 읽어 iBATIS 로 웹 DB 에 MERGE.
 * DB 트랜잭션 안에서 RFC 를 부르지 않도록 먼저 RFC 를 다 읽고 나서 트랜잭션을 연다.
 */
public class EquipSyncCommand extends AbstractCommand {

    private PmRfcDao rfc = new PmRfcDao();
    private EquipmentDao dao = new EquipmentDao();

    /** /pm/equipSync.do → /pm/equip/equipSync.jsp : SAP 쪽 목록과 웹 DB 매핑 상태를 같이 보여 줌 */
    public void equipSync(ErpContext ctx) throws Exception {
        DataMap param = ctx.getParam();
        if ("Y".equals(param.getString("searchYn"))) {
            List sapList = rfc.selectSapEquipList(param);
            for (int i = 0; i < sapList.size(); i++) {
                DataMap s = (DataMap) sapList.get(i);
                DataMap q = new DataMap();
                q.put("plantCd", param.getString("plantCd"));
                q.put("sapEqunr", s.getString("EQUNR"));
                DataMap local = dao.selectEquipBySapNo(q);
                s.put("WEB_EQUIP_NO", local == null ? "" : local.getString("EQUIP_NO"));
                s.put("SYNC_ST", local == null ? "NEW" : local.getString("SYNC_HASH").equals(hash(s)) ? "SAME" : "DIFF");
            }
            ctx.setResult("sapList", sapList);
        }
    }

    /** /pm/equipSyncRun.do (ajax) — 선택한 SAP 설비를 웹 DB 에 반영 */
    public void equipSyncRun(ErpContext ctx) throws Exception {
        DataMap param = ctx.getParam();
        String[] equnrs = param.getArray("chkEqunr");
        param.put("changedSince", "");
        List sapList = rfc.selectSapEquipList(param);  // 트랜잭션 밖에서 RFC

        int cnt = 0;
        SqlMapClient sm = dao.getSqlMapClient();
        try {
            sm.startTransaction();
            for (int i = 0; i < sapList.size(); i++) {
                DataMap s = (DataMap) sapList.get(i);
                if (!contains(equnrs, s.getString("EQUNR"))) continue;
                DataMap m = new DataMap();
                m.put("plantCd", param.getString("plantCd"));
                m.put("sapEqunr", s.getString("EQUNR"));
                m.put("equipNm", s.getString("EQKTX"));
                m.put("equipTypeCd", mapType(s.getString("EQTYP")));
                m.put("location", s.getString("PLTXT"));
                m.put("installDt", RfcUtil.toUiDate(s.getString("INBDT")));
                m.put("mgrDeptCd", s.getString("KOSTL"));
                m.put("syncHash", hash(s));
                m.put("loginUserId", param.getString("loginUserId"));
                dao.mergeEquipFromSap(m);
                cnt++;
            }
            sm.commitTransaction();
        } finally {
            sm.endTransaction();
        }
        ctx.setResult("count", new Integer(cnt));
        ctx.setMessage("PM.I010");
    }

    /** SAP 설비유형 → 웹 공통코드 PM001 */
    private String mapType(String eqtyp) {
        if ("M".equals(eqtyp)) return "10";   // 기계
        if ("E".equals(eqtyp)) return "20";   // 전기
        if ("I".equals(eqtyp)) return "30";   // 계장
        return "90";
    }

    private String hash(DataMap s) {
        return String.valueOf((s.getString("EQKTX") + s.getString("EQTYP") + s.getString("PLTXT") + s.getString("KOSTL") + s.getString("INBDT")).hashCode());
    }

    private boolean contains(String[] arr, String v) {
        for (int i = 0; i < arr.length; i++) if (arr[i].equals(v)) return true;
        return false;
    }
}
