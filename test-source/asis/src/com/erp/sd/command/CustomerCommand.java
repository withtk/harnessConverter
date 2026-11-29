package com.erp.sd.command;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import com.erp.fw.command.AbstractCommand;
import com.erp.fw.context.ErpContext;
import com.erp.fw.data.DataMap;
import com.erp.fw.rfc.RfcResult;
import com.erp.sd.rfc.CustomerRfcDao;

/** 거래처 관리 (메뉴 SD0101) */
public class CustomerCommand extends AbstractCommand {

    private CustomerRfcDao rfc = new CustomerRfcDao();

    /** /sd/customerList.do → /sd/customer/customerList.jsp (목록 + 우측 상세) */
    public void customerList(ErpContext ctx) throws Exception {
        DataMap param = ctx.getParam();
        if (param.getString("vkorg").length() == 0) param.put("vkorg", ctx.getUser().getSalesOrg());
        ctx.setResult("custList", rfc.selectCustomerList(param));
        if (param.getString("kunnr").length() > 0) {
            RfcResult r = rfc.selectCustomer(param);
            ctx.setResult("cust", r.getStructure("ES_CUST"));
            ctx.setResult("contactList", r.getTable("ET_CONTACT"));
        }
    }

    /** /sd/customerExtSave.do (ajax) */
    public void customerExtSave(ErpContext ctx) throws Exception {
        DataMap param = ctx.getParam();
        String[] seq = param.getArray("cSeq");
        String[] nm = param.getArray("cName");
        String[] tel = param.getArray("cTel");
        String[] email = param.getArray("cEmail");
        String[] flag = param.getArray("cFlag");
        List contacts = new ArrayList();
        for (int i = 0; i < nm.length; i++) {
            if (nm[i].length() == 0 && !"D".equals(flag[i])) continue;
            Map c = new HashMap();
            c.put("SEQNO", seq[i]);
            c.put("NAMEV", nm[i]);
            c.put("TELF1", tel[i]);
            c.put("SMTP_ADDR", email[i]);
            c.put("UPDKZ", flag[i].length() == 0 ? "U" : flag[i]);
            contacts.add(c);
        }
        rfc.saveCustomerExt(param, contacts);
        ctx.setMessage("CM.I001");
    }
}
