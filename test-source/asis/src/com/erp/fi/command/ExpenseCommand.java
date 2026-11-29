package com.erp.fi.command;

import java.util.ArrayList;
import java.util.List;

import com.erp.fi.rfc.AccDocRfcDao;
import com.erp.fw.command.AbstractCommand;
import com.erp.fw.context.ErpContext;
import com.erp.fw.context.ErpException;
import com.erp.fw.data.DataMap;
import com.erp.fw.rfc.RfcResult;

/** 경비 전표 조회 (FI0101) / 등록 (FI0201) */
public class ExpenseCommand extends AbstractCommand {

    private AccDocRfcDao rfc = new AccDocRfcDao();

    /** /fi/docList.do → /fi/doc/docList.jsp */
    public void docList(ErpContext ctx) throws Exception {
        DataMap param = ctx.getParam();
        if (param.getString("bukrs").length() == 0) param.put("bukrs", ctx.getUser().getCompanyCd());
        if (param.getString("gjahr").length() == 0) param.put("gjahr", com.erp.fw.util.DateUtil.today().substring(0, 4));
        if (param.getString("fromDt").length() == 0) {
            param.put("fromDt", com.erp.fw.util.DateUtil.today().substring(0, 8) + "01");
            param.put("toDt", com.erp.fw.util.DateUtil.today());
        }
        ctx.setResult("docList", rfc.selectDocList(param));
    }

    /** /fi/docDetail.do (ajax) — 목록에서 행 클릭 시 하단 라인 표시 */
    public void docDetail(ErpContext ctx) throws Exception {
        RfcResult r = rfc.selectDoc(ctx.getParam());
        ctx.setResult("header", r.getStructure("ES_HEADER"));
        ctx.setResult("items", r.getTable("ET_ITEM"));
    }

    /** /fi/expenseForm.do → /fi/expense/expenseRegist.jsp */
    public void expenseForm(ErpContext ctx) throws Exception {
        // 빈 화면. 원가센터·계정 목록은 화면에서 ajax (/cm/costCenterList.do)
    }

    /** /fi/expenseCheck.do (ajax) */
    public void expenseCheck(ErpContext ctx) throws Exception {
        DataMap param = ctx.getParam();
        ctx.setResult("messages", rfc.checkDoc(param, toLines(param)));
    }

    /** /fi/expensePost.do (ajax) */
    public void expensePost(ErpContext ctx) throws Exception {
        DataMap param = ctx.getParam();
        List lines = toLines(param);
        long dr = 0, cr = 0;
        for (int i = 0; i < lines.size(); i++) {
            DataMap l = (DataMap) lines.get(i);
            long a = Long.parseLong(l.getString("amount").replaceAll(",", ""));
            if ("C".equals(l.getString("shkzg"))) cr += a; else dr += a;
        }
        if (dr != cr) throw new ErpException("FI.E001"); // 차대변 금액이 일치하지 않습니다
        String[] key = rfc.postDoc(param, lines);
        ctx.setResult("belnr", key[0]);
        ctx.setResult("gjahr", key[2]);
        ctx.setMessage("FI.I001");
    }

    /** /fi/docReverse.do (ajax) */
    public void docReverse(ErpContext ctx) throws Exception {
        DataMap param = ctx.getParam();
        if (param.getString("revDt").length() == 0) param.put("revDt", com.erp.fw.util.DateUtil.today());
        ctx.setResult("revBelnr", rfc.reverseDoc(param));
        ctx.setMessage("FI.I002");
    }

    private List toLines(DataMap p) {
        String[] type = p.getArray("lineType");
        String[] shkzg = p.getArray("shkzg");
        String[] hkont = p.getArray("hkont");
        String[] kostl = p.getArray("kostl");
        String[] lifnr = p.getArray("lifnr");
        String[] amount = p.getArray("amount");
        String[] mwskz = p.getArray("mwskz");
        String[] taxBase = p.getArray("taxBase");
        String[] sgtxt = p.getArray("sgtxt");
        String[] zuonr = p.getArray("zuonr");
        List list = new ArrayList();
        for (int i = 0; i < type.length; i++) {
            if (amount[i].length() == 0) continue;
            DataMap l = new DataMap();
            l.put("lineType", type[i]);
            l.put("shkzg", shkzg[i]);
            l.put("hkont", hkont[i]);
            l.put("kostl", kostl[i]);
            l.put("lifnr", lifnr[i]);
            l.put("amount", amount[i]);
            l.put("mwskz", mwskz[i]);
            l.put("taxBase", taxBase[i]);
            l.put("sgtxt", sgtxt[i]);
            l.put("zuonr", zuonr[i]);
            l.put("zterm", "Z030");
            list.add(l);
        }
        return list;
    }
}
