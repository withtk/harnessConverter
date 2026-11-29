package com.erp.pp.command;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import com.erp.fw.command.AbstractCommand;
import com.erp.fw.context.ErpContext;
import com.erp.fw.context.ErpException;
import com.erp.fw.data.DataMap;
import com.erp.fw.rfc.RfcResult;
import com.erp.pp.rfc.ProdOrderRfcDao;

/** 생산오더 (PP0101) / 생산실적 (PP0201) */
public class ProdOrderCommand extends AbstractCommand {

    private ProdOrderRfcDao rfc = new ProdOrderRfcDao();

    /** /pp/orderList.do → /pp/order/prodOrderList.jsp */
    public void orderList(ErpContext ctx) throws Exception {
        DataMap param = ctx.getParam();
        if (param.getString("fromDt").length() == 0) {
            param.put("fromDt", com.erp.fw.util.DateUtil.today());
            param.put("toDt", com.erp.fw.util.DateUtil.addDay(com.erp.fw.util.DateUtil.today(), 7));
        }
        ctx.setResult("orderList", rfc.selectOrderList(param));
    }

    /** /pp/orderRelease.do (ajax) */
    public void orderRelease(ErpContext ctx) throws Exception {
        String[] aufnrs = ctx.getParam().getArray("chk");
        if (aufnrs.length == 0) throw new ErpException("PP.E001");
        List detail = rfc.releaseOrders(aufnrs);
        ctx.setResult("detail", detail);
        ctx.setMessage("PP.I001");
    }

    /** /pp/confirmForm.do → /pp/order/prodOrderConfirm.jsp */
    public void confirmForm(ErpContext ctx) throws Exception {
        RfcResult r = rfc.selectOrder(ctx.getParam());
        DataMap h = r.getStructure("ES_HEADER");
        if (h.getString("STAT").indexOf("REL") < 0 && h.getString("STAT").indexOf("PCNF") < 0) {
            ctx.setResult("_warn", "릴리즈되지 않은 오더입니다 (" + h.getString("STAT") + ")");
        }
        ctx.setResult("header", h);
        ctx.setResult("operList", r.getTable("ET_OPER"));
        ctx.setResult("compList", r.getTable("ET_COMP"));
        ctx.setResult("confList", r.getTable("ET_CONF"));
    }

    /**
     * /pp/confirmSave.do (ajax) — 실적(BAPI) 후 불량(Z) 저장. 두 RFC 가 같은 LUW 가 아니라서
     * 불량 저장이 실패하면 실적만 남는다 → 화면에서 불량만 다시 저장하도록 rueck/rmzhl 을 돌려준다.
     */
    public void confirmSave(ErpContext ctx) throws Exception {
        DataMap param = ctx.getParam();
        if (param.getString("budat").length() == 0) param.put("budat", com.erp.fw.util.DateUtil.today());
        String conf = rfc.createConfirmation(param);
        String[] cc = conf.split("/");
        ctx.setResult("rueck", cc[0]);
        ctx.setResult("rmzhl", cc.length > 1 ? cc[1] : "");

        String[] defCd = param.getArray("defectCd");
        String[] defQty = param.getArray("defectQty");
        List defects = new ArrayList();
        for (int i = 0; i < defCd.length; i++) {
            if (defCd[i].length() == 0) continue;
            Map d = new HashMap();
            d.put("ZDEFECT_CD", defCd[i]);
            d.put("ZDEFECT_QTY", defQty[i]);
            defects.add(d);
        }
        if (defects.size() > 0) {
            param.put("rueck", cc[0]);
            param.put("rmzhl", cc.length > 1 ? cc[1] : "");
            try {
                rfc.saveDefects(param, defects);
            } catch (Exception e) {
                log.error("불량 저장 실패 aufnr=" + param.getString("aufnr"), e);
                ctx.setResult("_warn", "실적은 저장되었으나 불량 내역 저장에 실패했습니다.");
            }
        }
        ctx.setMessage("PP.I002");
    }

    /** /pp/confirmCancel.do (ajax) */
    public void confirmCancel(ErpContext ctx) throws Exception {
        rfc.cancelConfirmation(ctx.getParam());
        ctx.setMessage("PP.I003");
    }
}
