package com.erp.sd.command;

import java.util.List;

import com.erp.fw.command.AbstractCommand;
import com.erp.fw.context.ErpContext;
import com.erp.fw.data.DataMap;
import com.erp.fw.rfc.RfcResult;
import com.erp.fw.rfc.RfcUtil;
import com.erp.sd.service.SalesOrderService;

/** 수주 (메뉴 SD0201) */
public class SalesOrderCommand extends AbstractCommand {

    private SalesOrderService service = new SalesOrderService();

    /** /sd/soList.do → /sd/so/soList.jsp */
    public void soList(ErpContext ctx) throws Exception {
        DataMap param = ctx.getParam();
        if (param.getString("vkorg").length() == 0) param.put("vkorg", ctx.getUser().getSalesOrg());
        if (param.getString("fromDt").length() == 0) {
            param.put("fromDt", com.erp.fw.util.DateUtil.addDay(com.erp.fw.util.DateUtil.today(), -14));
            param.put("toDt", com.erp.fw.util.DateUtil.today());
        }
        ctx.setResult("soList", service.getSoList(param));
    }

    /** /sd/soForm.do → /sd/so/soRegist.jsp */
    public void soForm(ErpContext ctx) throws Exception {
        DataMap param = ctx.getParam();
        if (param.getString("vbeln").length() > 0) {
            RfcResult r = service.getSo(param);
            ctx.setResult("header", r.getStructure("ES_HEADER"));
            ctx.setResult("itemList", r.getTable("ET_ITEM"));
            ctx.setResult("textList", r.getTable("ET_TEXT"));
        }
    }

    /** /sd/soSave.do (ajax) */
    public void soSave(ErpContext ctx) throws Exception {
        DataMap param = ctx.getParam();
        if (param.getString("vkorg").length() == 0) param.put("vkorg", ctx.getUser().getSalesOrg());
        String vbeln = service.saveSo(param);
        ctx.setResult("vbeln", vbeln);
        ctx.setMessage("CM.I001");
    }

    /** /sd/soDelete.do (ajax) */
    public void soDelete(ErpContext ctx) throws Exception {
        service.deleteSo(ctx.getParam());
        ctx.setMessage("CM.I002");
    }

    /** /sd/soSimulate.do (ajax) — 품목별 정가·할인·순액 */
    public void soSimulate(ErpContext ctx) throws Exception {
        RfcResult r = service.simulate(ctx.getParam());
        List items = r.getTable("ORDER_ITEMS_OUT");
        for (int i = 0; i < items.size(); i++) {
            DataMap it = (DataMap) items.get(i);
            it.put("NET_VALUE_UI", RfcUtil.toUiAmount(it.getString("NET_VALUE1"), it.getString("CURRENCY")));
        }
        ctx.setResult("items", items);
        ctx.setResult("messages", r.getTable("MESSAGETABLE"));
    }
}
