package com.erp.qm.command;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import com.erp.fw.command.AbstractCommand;
import com.erp.fw.context.ErpContext;
import com.erp.fw.data.DataMap;
import com.erp.fw.rfc.RfcResult;
import com.erp.qm.rfc.InspectionRfcDao;

/** 수입/최종 검사 (메뉴 QM0101) */
public class InspectionCommand extends AbstractCommand {

    private InspectionRfcDao rfc = new InspectionRfcDao();

    /** /qm/inspList.do → /qm/insp/inspList.jsp */
    public void inspList(ErpContext ctx) throws Exception {
        DataMap param = ctx.getParam();
        if (param.getString("fromDt").length() == 0) {
            param.put("fromDt", com.erp.fw.util.DateUtil.addDay(com.erp.fw.util.DateUtil.today(), -7));
            param.put("toDt", com.erp.fw.util.DateUtil.today());
            param.put("openOnlyYn", "Y");
            param.put("art", "01");
        }
        ctx.setResult("lotList", rfc.selectLotList(param));
    }

    /** /qm/inspResultForm.do → /qm/insp/inspResult.jsp */
    public void inspResultForm(ErpContext ctx) throws Exception {
        RfcResult r = rfc.selectLot(ctx.getParam());
        ctx.setResult("lot", r.getStructure("ES_LOT"));
        ctx.setResult("charList", r.getTable("ET_CHAR"));
    }

    /** /qm/inspResultSave.do (ajax) */
    public void inspResultSave(ErpContext ctx) throws Exception {
        DataMap param = ctx.getParam();
        String[] merknr = param.getArray("merknr");
        String[] messwert = param.getArray("messwert");
        String[] code1 = param.getArray("code1");
        String[] remark = param.getArray("remark");
        List results = new ArrayList();
        for (int i = 0; i < merknr.length; i++) {
            Map m = new HashMap();
            m.put("MERKNR", merknr[i]);
            m.put("MESSWERT", messwert[i].replaceAll(",", ""));
            m.put("CODE1", code1[i]);
            m.put("REMARK", remark[i]);
            results.add(m);
        }
        List judge = rfc.saveResult(param, results);
        boolean allPass = true;
        for (int i = 0; i < judge.size(); i++) {
            if ("R".equals(((DataMap) judge.get(i)).getString("MBEWERTG"))) allPass = false;
        }
        ctx.setResult("judge", judge);
        ctx.setResult("suggestVcode", allPass ? "A" : "R");
        ctx.setMessage("CM.I001");
    }

    /** /qm/usageDecision.do (ajax) */
    public void usageDecision(ErpContext ctx) throws Exception {
        String mblnr = rfc.usageDecision(ctx.getParam());
        ctx.setResult("mblnr", mblnr);
        ctx.setMessage("QM.I001");
    }
}
