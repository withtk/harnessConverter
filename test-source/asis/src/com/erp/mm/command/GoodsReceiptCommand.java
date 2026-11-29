package com.erp.mm.command;

import java.util.ArrayList;
import java.util.List;

import com.erp.fw.command.AbstractCommand;
import com.erp.fw.context.ErpContext;
import com.erp.fw.context.ErpException;
import com.erp.fw.data.DataMap;
import com.erp.mm.rfc.GoodsReceiptRfcDao;

/** 구매입고 (메뉴 MM0301). 체크한 PO 품목만 입고 */
public class GoodsReceiptCommand extends AbstractCommand {

    private GoodsReceiptRfcDao rfc = new GoodsReceiptRfcDao();

    /** /mm/grList.do → /mm/gr/grList.jsp (미입고 PO + 최근 입고 이력 두 그리드) */
    public void grList(ErpContext ctx) throws Exception {
        DataMap param = ctx.getParam();
        if (param.getString("fromDt").length() == 0) {
            param.put("fromDt", com.erp.fw.util.DateUtil.addDay(com.erp.fw.util.DateUtil.today(), -7));
            param.put("toDt", com.erp.fw.util.DateUtil.today());
        }
        ctx.setResult("poList", rfc.selectOpenPoList(param));
        ctx.setResult("histList", rfc.selectGrHistory(param));
    }

    /** /mm/grCreate.do (ajax). chk[] 는 선택된 행 인덱스 */
    public void grCreate(ErpContext ctx) throws Exception {
        DataMap param = ctx.getParam();
        String[] chk = param.getArray("chk");
        if (chk.length == 0) throw new ErpException("MM.E020"); // 입고할 품목을 선택하세요

        String[] ebeln = param.getArray("ebeln");
        String[] ebelp = param.getArray("ebelp");
        String[] matnr = param.getArray("matnr");
        String[] qty = param.getArray("grQty");
        String[] meins = param.getArray("meins");
        String[] lgort = param.getArray("lgort");
        String[] charg = param.getArray("charg");

        List items = new ArrayList();
        for (int i = 0; i < chk.length; i++) {
            int idx = Integer.parseInt(chk[i]);
            DataMap it = new DataMap();
            it.put("ebeln", ebeln[idx]);
            it.put("ebelp", ebelp[idx]);
            it.put("matnr", matnr[idx]);
            it.put("qty", qty[idx]);
            it.put("meins", meins[idx]);
            it.put("lgort", lgort[idx]);
            it.put("charg", charg[idx]);
            items.add(it);
        }
        if (param.getString("budat").length() == 0) param.put("budat", com.erp.fw.util.DateUtil.today());
        if (param.getString("bldat").length() == 0) param.put("bldat", param.getString("budat"));

        String[] doc = rfc.createGr(param, items);
        log.info("입고 " + doc[0] + "/" + doc[1] + " items=" + items.size());
        ctx.setResult("mblnr", doc[0]);
        ctx.setResult("mjahr", doc[1]);
        ctx.setMessage("MM.I003"); // 입고 처리되었습니다
    }

    /** /mm/grCancel.do (ajax) */
    public void grCancel(ErpContext ctx) throws Exception {
        DataMap param = ctx.getParam();
        if (param.getString("budat").length() == 0) param.put("budat", com.erp.fw.util.DateUtil.today());
        ctx.setResult("cancelDoc", rfc.cancelGr(param));
        ctx.setMessage("MM.I004"); // 입고 취소되었습니다
    }
}
