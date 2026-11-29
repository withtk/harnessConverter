package com.erp.mm.rfc;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import com.erp.fw.data.DataMap;
import com.erp.fw.rfc.BaseRfcDao;
import com.erp.fw.rfc.RfcParam;
import com.erp.fw.rfc.RfcResult;
import com.erp.fw.rfc.RfcUtil;

/**
 * 구매입고 — 표준 BAPI 사용.
 *   미입고 PO 목록  Z_MM_PO_OPEN_LIST
 *   입고 생성       BAPI_GOODSMVT_CREATE (GM_CODE 01, 이동유형 101) + BAPI_TRANSACTION_COMMIT
 *   입고 취소       BAPI_GOODSMVT_CANCEL + COMMIT
 *   입고 이력       Z_MM_GR_HISTORY
 */
public class GoodsReceiptRfcDao extends BaseRfcDao {

    public List selectOpenPoList(DataMap param) throws Exception {
        RfcParam p = new RfcParam()
                .setCommon(param)
                .set("I_LIFNR", RfcUtil.lifnrIn(param.getString("lifnr")))
                .set("I_EBELN", RfcUtil.alphaIn(param.getString("ebeln"), 10))
                .set("I_EINDT_TO", RfcUtil.toSapDate(param.getString("dueDtTo")))
                .out("ET_PO");
        return call("Z_MM_PO_OPEN_LIST", p).getTable("ET_PO");
    }

    /**
     * @param items ebeln, ebelp, matnr, qty, meins, lgort, charg(배치)
     * @return [자재문서번호, 연도]
     */
    public String[] createGr(DataMap param, List items) throws Exception {
        RfcParam p = new RfcParam()
                .setStructureField("GOODSMVT_HEADER", "PSTNG_DATE", RfcUtil.toSapDate(param.getString("budat")))
                .setStructureField("GOODSMVT_HEADER", "DOC_DATE", RfcUtil.toSapDate(param.getString("bldat")))
                .setStructureField("GOODSMVT_HEADER", "REF_DOC_NO", param.getString("xblnr"))   // 거래명세서 번호
                .setStructureField("GOODSMVT_HEADER", "PR_UNAME", param.getString("loginUserId").toUpperCase())
                .setStructureField("GOODSMVT_HEADER", "HEADER_TXT", param.getString("bktxt"))
                .setStructureField("GOODSMVT_CODE", "GM_CODE", "01")
                .out("RETURN");

        for (int i = 0; i < items.size(); i++) {
            DataMap it = (DataMap) items.get(i);
            Map row = new HashMap();
            row.put("MATERIAL", RfcUtil.matnrIn(it.getString("matnr")));
            row.put("PLANT", param.getString("plantCd"));
            row.put("STGE_LOC", it.getString("lgort"));
            row.put("BATCH", it.getString("charg"));
            row.put("MOVE_TYPE", "101");
            row.put("ENTRY_QNT", it.getString("qty").replaceAll(",", ""));
            row.put("ENTRY_UOM", it.getString("meins"));
            row.put("PO_NUMBER", RfcUtil.alphaIn(it.getString("ebeln"), 10));
            row.put("PO_ITEM", RfcUtil.alphaIn(it.getString("ebelp"), 5));
            row.put("MVT_IND", "B");
            p.addRow("GOODSMVT_ITEM", row);
        }
        RfcResult r = callAndCommit("BAPI_GOODSMVT_CREATE", p);
        return new String[] { r.getString("MATERIALDOCUMENT"), r.getString("MATDOCUMENTYEAR") };
    }

    public String cancelGr(DataMap param) throws Exception {
        RfcParam p = new RfcParam()
                .set("MATERIALDOCUMENT", param.getString("mblnr"))
                .set("MATDOCUMENTYEAR", param.getString("mjahr"))
                .set("GOODSMVT_PSTNG_DATE", RfcUtil.toSapDate(param.getString("budat")))
                .set("GOODSMVT_PR_UNAME", param.getString("loginUserId").toUpperCase())
                .out("RETURN");
        RfcResult r = callAndCommit("BAPI_GOODSMVT_CANCEL", p);
        return r.getStructure("GOODSMVT_HEADRET").getString("MAT_DOC");
    }

    public List selectGrHistory(DataMap param) throws Exception {
        RfcParam p = new RfcParam()
                .setCommon(param)
                .set("I_BUDAT_FR", RfcUtil.toSapDate(param.getString("fromDt")))
                .set("I_BUDAT_TO", RfcUtil.toSapDate(param.getString("toDt")))
                .set("I_LIFNR", RfcUtil.lifnrIn(param.getString("lifnr")))
                .out("ET_HIST");
        return call("Z_MM_GR_HISTORY", p).getTable("ET_HIST");
    }
}
