package com.erp.mm.rfc;

import java.util.List;

import com.erp.fw.dao.PageList;
import com.erp.fw.data.DataMap;
import com.erp.fw.rfc.BaseRfcDao;
import com.erp.fw.rfc.RfcParam;
import com.erp.fw.rfc.RfcResult;
import com.erp.fw.rfc.RfcUtil;

/** 자재 마스터·재고 (SAP MM). 자재 마스터 변경은 SAP GUI(MM02)에서만 하고 웹은 조회 + 일부 Z필드 수정만 */
public class MaterialRfcDao extends BaseRfcDao {

    /** Z_MM_MATERIAL_LIST → ET_LIST(MATNR, MAKTX, MTART, MATKL, MEINS, LVORM 삭제표시, ZZSPEC 규격, ZZMAKER 제조사) */
    public PageList selectMaterialList(DataMap param) throws Exception {
        RfcParam p = new RfcParam()
                .setCommon(param)
                .set("I_MATNR_FR", RfcUtil.matnrIn(param.getString("matnrFr")))
                .set("I_MATNR_TO", RfcUtil.matnrIn(param.getString("matnrTo")))
                .set("I_MAKTX", param.getString("maktx"))
                .set("I_MTART", param.getString("mtart"))
                .set("I_MATKL", param.getString("matkl"))
                .set("I_LVORM", RfcUtil.toSapFlag(param.getString("inclDelYn")))
                .set("I_MAXROWS", new Integer(3000))
                .out("ET_LIST");
        RfcResult r = call("Z_MM_MATERIAL_LIST", p);
        param.put("_overMax", "X".equals(r.getString("E_OVER_MAX")) ? "Y" : "N");
        return toPageList(r.getTable("ET_LIST"), param);
    }

    /**
     * Z_MM_MATERIAL_DETAIL → ES_BASIC(기본), ES_PLANT(공장뷰: DISPO MRP관리자, BESKZ 조달유형, EISBE 안전재고),
     * ET_UNIT(대체단위), ET_STOCK(저장위치별 재고 LGORT, LABST 가용, INSME 품질검사, SPEME 보류)
     */
    public RfcResult selectMaterialDetail(DataMap param) throws Exception {
        RfcParam p = new RfcParam()
                .setCommon(param)
                .set("I_MATNR", RfcUtil.matnrIn(param.getString("matnr")))
                .outStructure("ES_BASIC")
                .outStructure("ES_PLANT")
                .out("ET_UNIT")
                .out("ET_STOCK");
        return call("Z_MM_MATERIAL_DETAIL", p);
    }

    /** Z_MM_MATERIAL_ZFIELD_UPDATE: 규격·제조사 같은 사내 Z필드만 수정 (내부 COMMIT WORK 함) */
    public void updateMaterialZField(DataMap param) throws Exception {
        RfcParam p = new RfcParam()
                .setCommon(param)
                .set("I_MATNR", RfcUtil.matnrIn(param.getString("matnr")))
                .setStructureField("IS_ZFIELD", "ZZSPEC", param.getString("zzspec"))
                .setStructureField("IS_ZFIELD", "ZZMAKER", param.getString("zzmaker"))
                .setStructureField("IS_ZFIELD", "ZZREMARK", param.getString("zzremark"));
        call("Z_MM_MATERIAL_ZFIELD_UPDATE", p);
    }

    /** BAPI_MATERIAL_AVAILABILITY: 가용량 체크 (구매요청·수주 등록 시 공용) */
    public String getAvailableQty(String werks, String matnr, String meins) throws Exception {
        RfcParam p = new RfcParam()
                .set("PLANT", werks)
                .set("MATERIAL", RfcUtil.matnrIn(matnr))
                .set("UNIT", meins)
                .set("CHECK_RULE", "A")
                .out("WMDVEX");
        RfcResult r = call("BAPI_MATERIAL_AVAILABILITY", p);
        List rows = r.getTable("WMDVEX");
        if (rows.size() == 0) return "0";
        return RfcUtil.normalizeSign(((DataMap) rows.get(0)).getString("COM_QTY"));
    }
}
