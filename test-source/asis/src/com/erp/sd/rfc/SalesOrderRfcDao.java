package com.erp.sd.rfc;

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
 * 수주(Sales Order).
 *   목록/상세  Z_SD_SO_LIST, Z_SD_SO_DETAIL (사내 Z — 표준 BAPI_SALESORDER_GETLIST 는 필드가 모자라서)
 *   생성       BAPI_SALESORDER_CREATEFROMDAT2
 *   변경/삭제  BAPI_SALESORDER_CHANGE  (변경 필드마다 *_INX 구조에 'X', 품목 삭제는 UPDATEFLAG='D')
 *   가격 시뮬  BAPI_SALESORDER_SIMULATE (등록 화면 '금액계산' 버튼)
 *
 * 생성/변경은 BAPI 라 직접 COMMIT 해야 한다 → callAndCommit. 신용한도 초과 같은 W 메시지는 성공으로 본다.
 */
public class SalesOrderRfcDao extends BaseRfcDao {

    public PageList selectSoList(DataMap param) throws Exception {
        RfcParam p = new RfcParam()
                .set("I_VKORG", param.getString("vkorg"))
                .set("I_VTWEG", param.getString("vtweg"))
                .set("I_SPART", param.getString("spart"))
                .set("I_KUNNR", RfcUtil.kunnrIn(param.getString("kunnr")))
                .set("I_AUART", param.getString("auart"))
                .set("I_ERDAT_FR", RfcUtil.toSapDate(param.getString("fromDt")))
                .set("I_ERDAT_TO", RfcUtil.toSapDate(param.getString("toDt")))
                .set("I_VBELN", RfcUtil.vbelnIn(param.getString("vbeln")))
                .set("I_GBSTK", param.getString("gbstk"))     // 전체처리상태 A 미처리 B 부분 C 완료
                .set("I_ERNAM", param.getString("onlyMineYn").equals("Y") ? param.getString("loginUserId").toUpperCase() : "")
                .out("ET_LIST");
        return toPageList(call("Z_SD_SO_LIST", p).getTable("ET_LIST"), param);
    }

    /** ES_HEADER(VBELN, AUART, VKORG, VTWEG, SPART, KUNNR, NAME1, KUNWE 납품처, BSTKD 고객PO, VDATU 납기요청, NETWR, WAERS, GBSTK)
     *  ET_ITEM(POSNR, MATNR, ARKTX, KWMENG, VRKME, NETPR, NETWR, WERKS, LGORT, ABGRU 거부사유, LFSTA 납품상태)
     *  ET_PARTNER, ET_TEXT */
    public RfcResult selectSo(DataMap param) throws Exception {
        RfcParam p = new RfcParam()
                .set("I_VBELN", RfcUtil.vbelnIn(param.getString("vbeln")))
                .outStructure("ES_HEADER")
                .out("ET_ITEM")
                .out("ET_PARTNER")
                .out("ET_TEXT");
        return call("Z_SD_SO_DETAIL", p);
    }

    /** @return 수주번호 SALESDOCUMENT */
    public String createSo(DataMap h, List items) throws Exception {
        RfcParam p = new RfcParam()
                .setStructureField("ORDER_HEADER_IN", "DOC_TYPE", h.getString("auart"))
                .setStructureField("ORDER_HEADER_IN", "SALES_ORG", h.getString("vkorg"))
                .setStructureField("ORDER_HEADER_IN", "DISTR_CHAN", h.getString("vtweg"))
                .setStructureField("ORDER_HEADER_IN", "DIVISION", h.getString("spart"))
                .setStructureField("ORDER_HEADER_IN", "PURCH_NO_C", h.getString("bstkd"))
                .setStructureField("ORDER_HEADER_IN", "REQ_DATE_H", RfcUtil.toSapDate(h.getString("vdatu")))
                .setStructureField("ORDER_HEADER_IN", "PMNTTRMS", h.getString("zterm"))
                .out("RETURN");

        Map sp = new HashMap();
        sp.put("PARTN_ROLE", "AG");   // 판매처
        sp.put("PARTN_NUMB", RfcUtil.kunnrIn(h.getString("kunnr")));
        p.addRow("ORDER_PARTNERS", sp);
        Map sh = new HashMap();
        sh.put("PARTN_ROLE", "WE");   // 납품처 (없으면 판매처와 동일)
        sh.put("PARTN_NUMB", RfcUtil.kunnrIn(h.getString("kunwe").length() > 0 ? h.getString("kunwe") : h.getString("kunnr")));
        p.addRow("ORDER_PARTNERS", sh);

        for (int i = 0; i < items.size(); i++) {
            DataMap it = (DataMap) items.get(i);
            String posnr = RfcUtil.alphaIn(String.valueOf((i + 1) * 10), 6);

            Map item = new HashMap();
            item.put("ITM_NUMBER", posnr);
            item.put("MATERIAL", RfcUtil.matnrIn(it.getString("matnr")));
            item.put("PLANT", it.getString("werks"));
            item.put("STORE_LOC", it.getString("lgort"));
            item.put("TARGET_QU", it.getString("vrkme"));
            p.addRow("ORDER_ITEMS_IN", item);

            Map sched = new HashMap();
            sched.put("ITM_NUMBER", posnr);
            sched.put("REQ_QTY", it.getString("kwmeng").replaceAll(",", ""));
            sched.put("REQ_DATE", RfcUtil.toSapDate(h.getString("vdatu")));
            p.addRow("ORDER_SCHEDULES_IN", sched);

            // 수기 단가 (조건유형 ZPR0) — 입력된 경우만
            if (it.getString("netpr").length() > 0) {
                Map cond = new HashMap();
                cond.put("ITM_NUMBER", posnr);
                cond.put("COND_TYPE", "ZPR0");
                cond.put("COND_VALUE", RfcUtil.toSapAmount(it.getString("netpr"), "KRW"));
                cond.put("CURRENCY", "KRW");
                p.addRow("ORDER_CONDITIONS_IN", cond);
            }
        }
        RfcResult r = callAndCommit("BAPI_SALESORDER_CREATEFROMDAT2", p);
        return RfcUtil.alphaOut(r.getString("SALESDOCUMENT"));
    }

    /**
     * 변경. 헤더는 납기·고객PO 만, 품목은 수량·단가, 삭제(UPDATEFLAG D), 추가(I).
     * BAPI_SALESORDER_CHANGE 는 *_INX 에 X 를 찍은 필드만 반영한다.
     */
    public void changeSo(DataMap h, List items) throws Exception {
        String vbeln = RfcUtil.vbelnIn(h.getString("vbeln"));
        RfcParam p = new RfcParam()
                .set("SALESDOCUMENT", vbeln)
                .setStructureField("ORDER_HEADER_IN", "PURCH_NO_C", h.getString("bstkd"))
                .setStructureField("ORDER_HEADER_IN", "REQ_DATE_H", RfcUtil.toSapDate(h.getString("vdatu")))
                .setStructureField("ORDER_HEADER_INX", "UPDATEFLAG", "U")
                .setStructureField("ORDER_HEADER_INX", "PURCH_NO_C", "X")
                .setStructureField("ORDER_HEADER_INX", "REQ_DATE_H", "X")
                .out("RETURN");

        for (int i = 0; i < items.size(); i++) {
            DataMap it = (DataMap) items.get(i);
            String flag = it.getString("updkz");
            String posnr = RfcUtil.alphaIn(it.getString("posnr"), 6);

            Map item = new HashMap();
            Map itemx = new HashMap();
            item.put("ITM_NUMBER", posnr);
            itemx.put("ITM_NUMBER", posnr);
            itemx.put("UPDATEFLAG", flag);
            if (!"D".equals(flag)) {
                item.put("MATERIAL", RfcUtil.matnrIn(it.getString("matnr")));
                item.put("TARGET_QU", it.getString("vrkme"));
                itemx.put("MATERIAL", "I".equals(flag) ? "X" : "");
                itemx.put("TARGET_QU", "X");

                Map sch = new HashMap();
                Map schx = new HashMap();
                sch.put("ITM_NUMBER", posnr);
                sch.put("SCHED_LINE", "0001");
                sch.put("REQ_QTY", it.getString("kwmeng").replaceAll(",", ""));
                schx.put("ITM_NUMBER", posnr);
                schx.put("SCHED_LINE", "0001");
                schx.put("UPDATEFLAG", flag);
                schx.put("REQ_QTY", "X");
                p.addRow("SCHEDULE_LINES", sch);
                p.addRow("SCHEDULE_LINESX", schx);
            }
            p.addRow("ORDER_ITEM_IN", item);
            p.addRow("ORDER_ITEM_INX", itemx);
        }
        callAndCommit("BAPI_SALESORDER_CHANGE", p);
    }

    /** 전체 삭제: 헤더 UPDATEFLAG=D */
    public void deleteSo(DataMap param) throws Exception {
        RfcParam p = new RfcParam()
                .set("SALESDOCUMENT", RfcUtil.vbelnIn(param.getString("vbeln")))
                .setStructureField("ORDER_HEADER_INX", "UPDATEFLAG", "D")
                .out("RETURN");
        callAndCommit("BAPI_SALESORDER_CHANGE", p);
    }

    /** 거부 사유 일괄 설정 (삭제 대신 쓰는 운영 관행 — 납품이 일부 된 수주는 삭제가 안 됨) */
    public void rejectItems(DataMap param, String[] posnrs, String abgru) throws Exception {
        RfcParam p = new RfcParam()
                .set("SALESDOCUMENT", RfcUtil.vbelnIn(param.getString("vbeln")))
                .setStructureField("ORDER_HEADER_INX", "UPDATEFLAG", "U")
                .out("RETURN");
        for (int i = 0; i < posnrs.length; i++) {
            Map item = new HashMap();
            item.put("ITM_NUMBER", RfcUtil.alphaIn(posnrs[i], 6));
            item.put("REASON_REJ", abgru);
            Map itemx = new HashMap();
            itemx.put("ITM_NUMBER", RfcUtil.alphaIn(posnrs[i], 6));
            itemx.put("UPDATEFLAG", "U");
            itemx.put("REASON_REJ", "X");
            p.addRow("ORDER_ITEM_IN", item);
            p.addRow("ORDER_ITEM_INX", itemx);
        }
        callAndCommit("BAPI_SALESORDER_CHANGE", p);
    }

    /** 가격 시뮬레이션 — COMMIT 없음. ORDER_ITEMS_OUT 의 NET_VALUE, ORDER_CONDITION_EX */
    public RfcResult simulate(DataMap h, List items) throws Exception {
        RfcParam p = new RfcParam()
                .setStructureField("ORDER_HEADER_IN", "DOC_TYPE", h.getString("auart"))
                .setStructureField("ORDER_HEADER_IN", "SALES_ORG", h.getString("vkorg"))
                .setStructureField("ORDER_HEADER_IN", "DISTR_CHAN", h.getString("vtweg"))
                .setStructureField("ORDER_HEADER_IN", "DIVISION", h.getString("spart"))
                .out("ORDER_ITEMS_OUT")
                .out("MESSAGETABLE");
        Map sp = new HashMap();
        sp.put("PARTN_ROLE", "AG");
        sp.put("PARTN_NUMB", RfcUtil.kunnrIn(h.getString("kunnr")));
        p.addRow("ORDER_PARTNERS", sp);
        for (int i = 0; i < items.size(); i++) {
            DataMap it = (DataMap) items.get(i);
            Map item = new HashMap();
            item.put("ITM_NUMBER", RfcUtil.alphaIn(String.valueOf((i + 1) * 10), 6));
            item.put("MATERIAL", RfcUtil.matnrIn(it.getString("matnr")));
            item.put("REQ_QTY", it.getString("kwmeng").replaceAll(",", "") + "000"); // 수량 3자리 소수 내부값
            p.addRow("ORDER_ITEMS_IN", item);
        }
        return call("BAPI_SALESORDER_SIMULATE", p);
    }
}
