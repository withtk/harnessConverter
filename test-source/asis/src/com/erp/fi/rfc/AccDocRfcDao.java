package com.erp.fi.rfc;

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
 * 회계 전표 (경비 전표).
 *   목록    Z_FI_DOC_LIST
 *   상세    Z_FI_DOC_DETAIL (ES_HEADER BKPF, ET_ITEM BSEG)
 *   검증    BAPI_ACC_DOCUMENT_CHECK  (COMMIT 없음 — 저장 전 '검증' 버튼)
 *   전기    BAPI_ACC_DOCUMENT_POST + COMMIT. OBJ_KEY = 전표번호(10)+회사코드(4)+연도(4)
 *   역분개  BAPI_ACC_DOCUMENT_REV_POST + COMMIT
 *
 * 금액: CURRENCYAMOUNT.AMT_DOCCUR 는 차변 +, 대변 - 로 넣는다. KRW 는 RfcUtil.toSapAmount 로 /100 하지 않는다!
 *       (BAPI 의 AMT_DOCCUR 는 외부 표현이라 변환 불필요 — Z RFC 의 CURR 필드와 다름. 2017 이중 변환 장애)
 */
public class AccDocRfcDao extends BaseRfcDao {

    public PageList selectDocList(DataMap param) throws Exception {
        RfcParam p = new RfcParam()
                .set("I_BUKRS", param.getString("bukrs"))
                .set("I_GJAHR", param.getString("gjahr"))
                .set("I_BUDAT_FR", RfcUtil.toSapDate(param.getString("fromDt")))
                .set("I_BUDAT_TO", RfcUtil.toSapDate(param.getString("toDt")))
                .set("I_BLART", param.getString("blart"))
                .set("I_KOSTL", param.getString("kostl"))
                .set("I_USNAM", "Y".equals(param.getString("onlyMineYn")) ? param.getString("loginUserId").toUpperCase() : "")
                .out("ET_LIST");
        return toPageList(call("Z_FI_DOC_LIST", p).getTable("ET_LIST"), param);
    }

    public RfcResult selectDoc(DataMap param) throws Exception {
        RfcParam p = new RfcParam()
                .set("I_BUKRS", param.getString("bukrs"))
                .set("I_BELNR", RfcUtil.alphaIn(param.getString("belnr"), 10))
                .set("I_GJAHR", param.getString("gjahr"))
                .outStructure("ES_HEADER")
                .out("ET_ITEM");
        return call("Z_FI_DOC_DETAIL", p);
    }

    private RfcParam buildDoc(DataMap h, List lines) {
        RfcParam p = new RfcParam()
                .setStructureField("DOCUMENTHEADER", "BUS_ACT", "RFBU")
                .setStructureField("DOCUMENTHEADER", "USERNAME", h.getString("loginUserId").toUpperCase())
                .setStructureField("DOCUMENTHEADER", "COMP_CODE", h.getString("bukrs"))
                .setStructureField("DOCUMENTHEADER", "DOC_DATE", RfcUtil.toSapDate(h.getString("bldat")))
                .setStructureField("DOCUMENTHEADER", "PSTNG_DATE", RfcUtil.toSapDate(h.getString("budat")))
                .setStructureField("DOCUMENTHEADER", "DOC_TYPE", h.getString("blart").length() == 0 ? "SA" : h.getString("blart"))
                .setStructureField("DOCUMENTHEADER", "HEADER_TXT", h.getString("bktxt"))
                .setStructureField("DOCUMENTHEADER", "REF_DOC_NO", h.getString("xblnr"))
                .out("RETURN");

        for (int i = 0; i < lines.size(); i++) {
            DataMap l = (DataMap) lines.get(i);
            String itemno = RfcUtil.alphaIn(String.valueOf(i + 1), 10);
            String type = l.getString("lineType"); // GL 비용 / AP 거래처 / TAX 부가세

            if ("AP".equals(type)) {
                Map ap = new HashMap();
                ap.put("ITEMNO_ACC", itemno);
                ap.put("VENDOR_NO", RfcUtil.lifnrIn(l.getString("lifnr")));
                ap.put("BLINE_DATE", RfcUtil.toSapDate(h.getString("bldat")));
                ap.put("PMNTTRMS", l.getString("zterm"));
                ap.put("ITEM_TEXT", l.getString("sgtxt"));
                p.addRow("ACCOUNTPAYABLE", ap);
            } else if ("TAX".equals(type)) {
                Map tx = new HashMap();
                tx.put("ITEMNO_ACC", itemno);
                tx.put("GL_ACCOUNT", "0021110100");
                tx.put("TAX_CODE", l.getString("mwskz"));
                tx.put("ACCT_KEY", "VST");
                tx.put("COND_KEY", "MWVS");
                p.addRow("ACCOUNTTAX", tx);
            } else {
                Map gl = new HashMap();
                gl.put("ITEMNO_ACC", itemno);
                gl.put("GL_ACCOUNT", RfcUtil.alphaIn(l.getString("hkont"), 10));
                gl.put("COSTCENTER", RfcUtil.alphaIn(l.getString("kostl"), 10));
                gl.put("TAX_CODE", l.getString("mwskz"));
                gl.put("ITEM_TEXT", l.getString("sgtxt"));
                gl.put("ALLOC_NMBR", l.getString("zuonr"));
                p.addRow("ACCOUNTGL", gl);
            }

            Map amt = new HashMap();
            amt.put("ITEMNO_ACC", itemno);
            amt.put("CURRENCY", "KRW");
            String a = l.getString("amount").replaceAll(",", "");
            amt.put("AMT_DOCCUR", "C".equals(l.getString("shkzg")) ? "-" + a : a);  // S 차변 H/C 대변
            if ("TAX".equals(type)) amt.put("AMT_BASE", l.getString("taxBase").replaceAll(",", ""));
            p.addRow("CURRENCYAMOUNT", amt);
        }
        return p;
    }

    /** @return RETURN 메시지 목록 (E 가 있어도 예외 대신 그대로 돌려줌 → 화면에 빨간 줄) */
    public List checkDoc(DataMap h, List lines) throws Exception {
        try {
            return call("BAPI_ACC_DOCUMENT_CHECK", buildDoc(h, lines)).getTable("RETURN");
        } catch (com.erp.fw.rfc.RfcException e) {
            List l = new java.util.ArrayList();
            DataMap m = new DataMap();
            m.put("TYPE", "E");
            m.put("MESSAGE", e.getSapMessage());
            l.add(m);
            return l;
        }
    }

    /** @return [전표번호, 회사, 연도] — OBJ_KEY 를 잘라서 */
    public String[] postDoc(DataMap h, List lines) throws Exception {
        RfcResult r = callAndCommit("BAPI_ACC_DOCUMENT_POST", buildDoc(h, lines));
        String key = r.getString("OBJ_KEY");
        return new String[] { key.substring(0, 10), key.substring(10, 14), key.substring(14, 18) };
    }

    public String reverseDoc(DataMap param) throws Exception {
        String objKey = RfcUtil.alphaIn(param.getString("belnr"), 10) + param.getString("bukrs") + param.getString("gjahr");
        RfcParam p = new RfcParam()
                .setStructureField("REVERSAL", "OBJ_TYPE", "BKPFF")
                .setStructureField("REVERSAL", "OBJ_KEY", objKey)
                .setStructureField("REVERSAL", "OBJ_KEY_R", objKey)
                .setStructureField("REVERSAL", "OBJ_SYS", "ECDCLNT100")
                .setStructureField("REVERSAL", "PSTNG_DATE", RfcUtil.toSapDate(param.getString("revDt")))
                .setStructureField("REVERSAL", "REASON_REV", param.getString("stgrd").length() == 0 ? "01" : param.getString("stgrd"))
                .setStructureField("REVERSAL", "COMP_CODE", param.getString("bukrs"))
                .set("BUS_ACT", "RFBU")
                .out("RETURN");
        RfcResult r = callAndCommit("BAPI_ACC_DOCUMENT_REV_POST", p);
        return r.getString("OBJ_KEY").substring(0, 10);
    }
}
