package com.erp.qm.rfc;

import java.util.List;
import java.util.Map;

import com.erp.fw.data.DataMap;
import com.erp.fw.rfc.BaseRfcDao;
import com.erp.fw.rfc.RfcParam;
import com.erp.fw.rfc.RfcResult;
import com.erp.fw.rfc.RfcUtil;

/**
 * 검사로트 / 결과 / 사용결정 — 전부 사내 Z RFC (표준 BAPI_INSPOPER_RECORDRESULTS 를 감쌈)
 *   Z_QM_INSPLOT_LIST, Z_QM_INSPLOT_DETAIL, Z_QM_INSP_RESULT_SAVE, Z_QM_USAGE_DECISION
 */
public class InspectionRfcDao extends BaseRfcDao {

    /** ET_LIST(PRUEFLOS, ART 검사유형, MATNR, MAKTX, CHARG, LOSMENGE, MENGENEINH, ENSTEHDAT, LIFNR, NAME1, VCODE 사용결정, STAT) */
    public List selectLotList(DataMap param) throws Exception {
        RfcParam p = new RfcParam()
                .setCommon(param)
                .set("I_ART", param.getString("art"))                // 01 입고검사 04 최종검사 ...
                .set("I_DATE_FR", RfcUtil.toSapDate(param.getString("fromDt")))
                .set("I_DATE_TO", RfcUtil.toSapDate(param.getString("toDt")))
                .set("I_MATNR", RfcUtil.matnrIn(param.getString("matnr")))
                .set("I_LIFNR", RfcUtil.lifnrIn(param.getString("lifnr")))
                .set("I_OPEN_ONLY", RfcUtil.toSapFlag(param.getString("openOnlyYn")))
                .out("ET_LIST");
        return call("Z_QM_INSPLOT_LIST", p).getTable("ET_LIST");
    }

    /** ES_LOT + ET_CHAR(검사특성: MERKNR, KURZTEXT, SOLLWERT 목표, TOLERANZOB 상한, TOLERANZUN 하한, MASSEINHSW 단위, QUANTITAET 정량여부, MESSWERT 측정값, CODE1 정성판정, MBEWERTG A/R) */
    public RfcResult selectLot(DataMap param) throws Exception {
        RfcParam p = new RfcParam()
                .set("I_PRUEFLOS", RfcUtil.alphaIn(param.getString("prueflos"), 12))
                .outStructure("ES_LOT")
                .out("ET_CHAR");
        return call("Z_QM_INSPLOT_DETAIL", p);
    }

    /** IT_RESULT 행: MERKNR, MESSWERT, CODE1, REMARK. SAP 에서 상·하한으로 A/R 판정해서 ET_JUDGE 로 돌려줌 */
    public List saveResult(DataMap param, List results) throws Exception {
        RfcParam p = new RfcParam()
                .set("I_PRUEFLOS", RfcUtil.alphaIn(param.getString("prueflos"), 12))
                .set("I_VORNR", "0010")
                .set("I_UNAME", param.getString("loginUserId").toUpperCase())
                .out("ET_JUDGE");
        for (int i = 0; i < results.size(); i++) p.addRow("IT_RESULT", (Map) results.get(i));
        return call("Z_QM_INSP_RESULT_SAVE", p).getTable("ET_JUDGE");
    }

    /** 사용결정: VCODE A 합격 R 불합격 S 특채. 불합격이면 SAP 에서 반품 이동(122) 자동 */
    public String usageDecision(DataMap param) throws Exception {
        RfcParam p = new RfcParam()
                .set("I_PRUEFLOS", RfcUtil.alphaIn(param.getString("prueflos"), 12))
                .set("I_VCODE", param.getString("vcode"))
                .set("I_VTEXT", param.getString("vtext"))
                .set("I_UNAME", param.getString("loginUserId").toUpperCase())
                .set("I_STOCK_POST", "X");
        return call("Z_QM_USAGE_DECISION", p).getString("E_MBLNR");
    }
}
