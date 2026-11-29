package com.erp.mm.command;

import com.erp.fw.command.AbstractCommand;
import com.erp.fw.context.ErpContext;
import com.erp.fw.data.DataMap;
import com.erp.fw.rfc.RfcException;
import com.erp.fw.rfc.RfcResult;
import com.erp.mm.service.PurchaseReqService;

/** 구매요청 (메뉴 MM0201) */
public class PurchaseReqCommand extends AbstractCommand {

    private PurchaseReqService service = new PurchaseReqService();

    /** /mm/prList.do → /mm/pr/prList.jsp */
    public void prList(ErpContext ctx) throws Exception {
        DataMap param = ctx.getParam();
        if (param.getString("fromDt").length() == 0) {
            param.put("fromDt", com.erp.fw.util.DateUtil.addMonth(com.erp.fw.util.DateUtil.today(), -1));
            param.put("toDt", com.erp.fw.util.DateUtil.today());
            param.put("onlyMineYn", "Y");
        }
        ctx.setResult("prList", service.getPrList(param));
    }

    /** /mm/prForm.do → /mm/pr/prRegist.jsp. banfn 있으면 수정 */
    public void prForm(ErpContext ctx) throws Exception {
        DataMap param = ctx.getParam();
        if (param.getString("banfn").length() > 0) {
            RfcResult r = service.getPr(param);
            ctx.setResult("header", r.getStructure("ES_HEADER"));
            ctx.setResult("itemList", r.getTable("ET_ITEM"));
            ctx.setResult("historyList", r.getTable("ET_HISTORY"));
        }
    }

    /** /mm/prSave.do (ajax). saveType=REQ 면 저장 후 결재 상신 */
    public void prSave(ErpContext ctx) throws Exception {
        DataMap param = ctx.getParam();
        if ("REQ".equals(param.getString("saveType"))) {
            try {
                String apprNo = service.saveAndRequest(param);
                ctx.setResult("banfn", param.getString("banfn"));
                ctx.setResult("apprNo", apprNo);
                ctx.setMessage("MM.I002"); // 결재 상신되었습니다
            } catch (RfcException e) {
                if (param.getString("banfn").length() > 0) {
                    // 저장은 됐고 상신만 실패
                    ctx.setResult("banfn", param.getString("banfn"));
                    ctx.setResult("_warn", e.getSapMessage());
                    ctx.setMessage("MM.W001"); // 저장은 되었으나 상신에 실패했습니다
                } else {
                    throw e;
                }
            }
        } else {
            ctx.setResult("banfn", service.savePr(param));
            ctx.setMessage("CM.I001");
        }
    }

    /** /mm/prDelete.do (ajax) */
    public void prDelete(ErpContext ctx) throws Exception {
        service.deletePr(ctx.getParam());
        ctx.setMessage("CM.I002"); // 삭제되었습니다
    }

    /** /mm/stockCheck.do (ajax) — 품목 행에서 자재 고르면 가용재고 표시 */
    public void stockCheck(ErpContext ctx) throws Exception {
        ctx.setResult("availQty", service.checkStock(ctx.getParam()));
    }
}
