package com.erp.pp.rfc;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import com.erp.fw.dao.PageList;
import com.erp.fw.data.DataMap;
import com.erp.fw.rfc.BaseRfcDao;
import com.erp.fw.rfc.RfcParam;
import com.erp.fw.rfc.RfcResult;
import com.erp.fw.rfc.RfcUtil;

/**
 * 생산오더 / 실적
 *   목록      Z_PP_PRODORD_LIST
 *   상세      Z_PP_PRODORD_DETAIL (ES_HEADER, ET_OPER 공정, ET_COMP 자재소요, ET_CONF 실적이력)
 *   릴리즈    BAPI_PRODORD_RELEASE + COMMIT
 *   실적      BAPI_PRODORDCONF_CREATE_TT (공정별 실적 + 자동 GI/GR) + COMMIT
 *   실적취소  BAPI_PRODORDCONF_CANCEL + COMMIT
 *   불량등록  Z_PP_DEFECT_SAVE (사내 Z 테이블 ZPPT_DEFECT — 내부 COMMIT)
 */
public class ProdOrderRfcDao extends BaseRfcDao {

    public PageList selectOrderList(DataMap param) throws Exception {
        RfcParam p = new RfcParam()
                .setCommon(param)
                .set("I_GSTRP_FR", RfcUtil.toSapDate(param.getString("fromDt")))
                .set("I_GSTRP_TO", RfcUtil.toSapDate(param.getString("toDt")))
                .set("I_AUART", param.getString("auart"))
                .set("I_FEVOR", param.getString("fevor"))          // 생산관리자
                .set("I_ARBPL", param.getString("arbpl"))          // 작업장
                .set("I_MATNR", RfcUtil.matnrIn(param.getString("matnr")))
                .set("I_STAT", param.getString("stat"))            // CRTD / REL / PCNF / CNF / TECO
                .out("ET_LIST");
        return toPageList(call("Z_PP_PRODORD_LIST", p).getTable("ET_LIST"), param);
    }

    public RfcResult selectOrder(DataMap param) throws Exception {
        RfcParam p = new RfcParam()
                .set("I_AUFNR", RfcUtil.aufnrIn(param.getString("aufnr")))
                .outStructure("ES_HEADER")
                .out("ET_OPER")
                .out("ET_COMP")
                .out("ET_CONF");
        return call("Z_PP_PRODORD_DETAIL", p);
    }

    /** 여러 오더 릴리즈 — 한 번에 ORDERS 테이블로 */
    public List releaseOrders(String[] aufnrs) throws Exception {
        RfcParam p = new RfcParam().out("DETAIL_RETURN");
        for (int i = 0; i < aufnrs.length; i++) {
            Map row = new HashMap();
            row.put("ORDER_NUMBER", RfcUtil.aufnrIn(aufnrs[i]));
            p.addRow("ORDERS", row);
        }
        RfcResult r = callAndCommit("BAPI_PRODORD_RELEASE", p);
        return r.getTable("DETAIL_RETURN");
    }

    /**
     * 공정 실적. 마지막 공정이면 FIN_CONF='1'(최종확정)로 보내 자동 GR 이 일어나게 한다.
     * GOODSMOVEMENTS 를 비워 보내면 SAP 가 BOM 기준 백플러시.
     */
    public String createConfirmation(DataMap param) throws Exception {
        Map tt = new HashMap();
        tt.put("ORDERID", RfcUtil.aufnrIn(param.getString("aufnr")));
        tt.put("OPERATION", param.getString("vornr"));
        tt.put("YIELD", param.getString("yield").replaceAll(",", ""));
        tt.put("SCRAP", param.getString("scrap").replaceAll(",", ""));
        tt.put("CONF_QUAN_UNIT", param.getString("meins"));
        tt.put("CONF_ACTIVITY1", param.getString("setupMin"));   // 준비시간
        tt.put("CONF_ACTI_UNIT1", "MIN");
        tt.put("CONF_ACTIVITY2", param.getString("machineMin")); // 기계시간
        tt.put("CONF_ACTI_UNIT2", "MIN");
        tt.put("CONF_ACTIVITY3", param.getString("laborMin"));   // 인건시간
        tt.put("CONF_ACTI_UNIT3", "MIN");
        tt.put("POSTG_DATE", RfcUtil.toSapDate(param.getString("budat")));
        tt.put("FIN_CONF", "Y".equals(param.getString("finalYn")) ? "1" : "");
        tt.put("CONF_TEXT", param.getString("confText"));
        tt.put("EXEC_START_DATE", RfcUtil.toSapDate(param.getString("startDt")));
        tt.put("EXEC_FIN_DATE", RfcUtil.toSapDate(param.getString("endDt")));

        RfcParam p = new RfcParam()
                .set("POST_WRONG_ENTRIES", "0")
                .set("TESTRUN", "")
                .addRow("TIMETICKETS", tt)
                .out("DETAIL_RETURN");
        RfcResult r = callAndCommit("BAPI_PRODORDCONF_CREATE_TT", p);
        List ret = r.getTable("DETAIL_RETURN");
        return ret.size() == 0 ? "" : ((DataMap) ret.get(0)).getString("CONF_NO") + "/" + ((DataMap) ret.get(0)).getString("CONF_CNT");
    }

    public void cancelConfirmation(DataMap param) throws Exception {
        RfcParam p = new RfcParam()
                .set("CONFIRMATION", param.getString("rueck"))
                .set("CONFIRMATIONCOUNTER", param.getString("rmzhl"))
                .set("POSTG_DATE", RfcUtil.toSapDate(com.erp.fw.util.DateUtil.today()))
                .set("CONFTEXT", "웹 취소 " + param.getString("loginUserId"));
        callAndCommit("BAPI_PRODORDCONF_CANCEL", p);
    }

    /** 불량 상세 (사내 Z). 실적의 SCRAP 수량과 합이 맞아야 SAP 에서 통과 */
    public void saveDefects(DataMap param, List defects) throws Exception {
        RfcParam p = new RfcParam()
                .setCommon(param)
                .set("I_AUFNR", RfcUtil.aufnrIn(param.getString("aufnr")))
                .set("I_VORNR", param.getString("vornr"))
                .set("I_RUECK", param.getString("rueck"))
                .set("I_RMZHL", param.getString("rmzhl"));
        for (int i = 0; i < defects.size(); i++) p.addRow("IT_DEFECT", (Map) defects.get(i));
        call("Z_PP_DEFECT_SAVE", p);
    }
}
