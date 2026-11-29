package com.erp.mm.command;

import com.erp.fw.command.AbstractCommand;
import com.erp.fw.context.ErpContext;
import com.erp.fw.data.DataMap;
import com.erp.fw.rfc.RfcResult;
import com.erp.mm.rfc.MaterialRfcDao;

/** 자재 조회 (메뉴 MM0101). Service 없이 RfcDao 직접 */
public class MaterialCommand extends AbstractCommand {

    private MaterialRfcDao rfc = new MaterialRfcDao();

    /** /mm/materialList.do → /mm/material/materialList.jsp */
    public void materialList(ErpContext ctx) throws Exception {
        DataMap param = ctx.getParam();
        if (!"Y".equals(param.getString("searchYn"))) return; // 첫 진입은 조회 안 함 (3000건 RFC 가 느려서)
        ctx.setResult("matList", rfc.selectMaterialList(param));
    }

    /** /mm/materialDetail.do → /mm/material/materialDetail.jsp (팝업) */
    public void materialDetail(ErpContext ctx) throws Exception {
        RfcResult r = rfc.selectMaterialDetail(ctx.getParam());
        ctx.setResult("basic", r.getStructure("ES_BASIC"));
        ctx.setResult("plant", r.getStructure("ES_PLANT"));
        ctx.setResult("unitList", r.getTable("ET_UNIT"));
        ctx.setResult("stockList", r.getTable("ET_STOCK"));
    }

    /** /mm/materialZFieldSave.do (ajax) */
    public void materialZFieldSave(ErpContext ctx) throws Exception {
        rfc.updateMaterialZField(ctx.getParam());
        ctx.setMessage("CM.I001");
    }
}
