package com.erp.mm.rfc;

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
 * 구매요청(PR) CRUD — 전부 사내 Z RFC (표준 BAPI_PR_CREATE 는 결재 연동 Z필드 때문에 안 씀).
 *   목록  Z_MM_PR_LIST
 *   상세  Z_MM_PR_DETAIL
 *   저장  Z_MM_PR_SAVE  (I_MODE = C 신규 / U 수정. 품목은 IT_ITEM 전체를 다시 보냄, UPDKZ = I/U/D)
 *   삭제  Z_MM_PR_DELETE (결재 상신 전만)
 *   상신  Z_MM_PR_APPROVAL_REQ (그룹웨어 결재 연동 — SAP 에서 결재문서 번호를 채번)
 */
public class PurchaseReqRfcDao extends BaseRfcDao {

    public PageList selectPrList(DataMap param) throws Exception {
        RfcParam p = new RfcParam()
                .setCommon(param)
                .set("I_BADAT_FR", RfcUtil.toSapDate(param.getString("fromDt")))
                .set("I_BADAT_TO", RfcUtil.toSapDate(param.getString("toDt")))
                .set("I_BANFN", RfcUtil.alphaIn(param.getString("banfn"), 10))
                .set("I_AFNAM", param.getString("afnam"))        // 요청자
                .set("I_ZSTATUS", param.getString("prStatus"))   // 10 작성 20 상신 30 승인 40 PO생성 90 반려
                .set("I_ONLY_MINE", RfcUtil.toSapFlag(param.getString("onlyMineYn")))
                .out("ET_LIST");
        return toPageList(call("Z_MM_PR_LIST", p).getTable("ET_LIST"), param);
    }

    /** ES_HEADER(BANFN, BSART, BADAT, AFNAM, ZSTATUS, ZAPPR_NO, ZTITLE) + ET_ITEM(BNFPO, MATNR, TXZ01, MENGE, MEINS, LFDAT, PREIS, WAERS, LGORT, LIFNR) */
    public RfcResult selectPr(DataMap param) throws Exception {
        RfcParam p = new RfcParam()
                .setCommon(param)
                .set("I_BANFN", RfcUtil.alphaIn(param.getString("banfn"), 10))
                .outStructure("ES_HEADER")
                .out("ET_ITEM")
                .out("ET_HISTORY");
        return call("Z_MM_PR_DETAIL", p);
    }

    /** @return 구매요청번호 (E_BANFN) */
    public String savePr(DataMap header, List items) throws Exception {
        String banfn = header.getString("banfn");
        RfcParam p = new RfcParam()
                .setCommon(header)
                .set("I_MODE", banfn.length() == 0 ? "C" : "U")
                .setStructureField("IS_HEADER", "BANFN", RfcUtil.alphaIn(banfn, 10))
                .setStructureField("IS_HEADER", "BSART", header.getString("bsart"))
                .setStructureField("IS_HEADER", "ZTITLE", header.getString("title"))
                .setStructureField("IS_HEADER", "AFNAM", header.getString("loginUserId").toUpperCase())
                .setStructureField("IS_HEADER", "EKGRP", header.getString("ekgrp"))
                .setStructureField("IS_HEADER", "ZREMARK", header.getString("remark"));

        for (int i = 0; i < items.size(); i++) {
            DataMap it = (DataMap) items.get(i);
            Map row = new HashMap();
            row.put("BNFPO", it.getString("bnfpo"));
            row.put("UPDKZ", it.getString("updkz"));
            row.put("MATNR", RfcUtil.matnrIn(it.getString("matnr")));
            row.put("MENGE", it.getString("menge").replaceAll(",", ""));
            row.put("MEINS", it.getString("meins"));
            row.put("LFDAT", RfcUtil.toSapDate(it.getString("lfdat")));
            row.put("PREIS", RfcUtil.toSapAmount(it.getString("preis"), "KRW"));
            row.put("WAERS", "KRW");
            row.put("LGORT", it.getString("lgort"));
            row.put("LIFNR", RfcUtil.lifnrIn(it.getString("lifnr")));
            p.addRow("IT_ITEM", row);
        }
        RfcResult r = call("Z_MM_PR_SAVE", p);
        return RfcUtil.alphaOut(r.getString("E_BANFN"));
    }

    public void deletePr(DataMap param) throws Exception {
        RfcParam p = new RfcParam()
                .setCommon(param)
                .set("I_BANFN", RfcUtil.alphaIn(param.getString("banfn"), 10));
        call("Z_MM_PR_DELETE", p);
    }

    /** @return 결재문서번호 E_APPR_NO */
    public String requestApproval(DataMap param) throws Exception {
        RfcParam p = new RfcParam()
                .setCommon(param)
                .set("I_BANFN", RfcUtil.alphaIn(param.getString("banfn"), 10))
                .set("I_APPR_LINE", param.getString("apprLine"));   // "사번|사번|사번"
        return call("Z_MM_PR_APPROVAL_REQ", p).getString("E_APPR_NO");
    }
}
