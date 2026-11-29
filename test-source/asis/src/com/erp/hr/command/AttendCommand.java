package com.erp.hr.command;

import com.erp.fw.command.AbstractCommand;
import com.erp.fw.context.ErpContext;
import com.erp.fw.context.ErpException;
import com.erp.fw.context.UserInfo;
import com.erp.fw.data.DataMap;
import com.erp.hr.rfc.AttendRfcDao;

/** 근태 신청 (메뉴 HR0101) */
public class AttendCommand extends AbstractCommand {

    private AttendRfcDao rfc = new AttendRfcDao();

    /** /hr/attendList.do → /hr/attend/attendList.jsp (내 연차 잔여 + 신청 목록) */
    public void attendList(ErpContext ctx) throws Exception {
        DataMap param = ctx.getParam();
        UserInfo user = ctx.getUser();
        param.put("pernr", user.getEmpNo());
        if ("Y".equals(param.getString("teamYn")) && user.isTeamLeader()) {
            param.put("pernr", "");
            param.put("orgeh", user.getOrgUnit());
        }
        if (param.getString("fromDt").length() == 0) {
            String y = com.erp.fw.util.DateUtil.today().substring(0, 4);
            param.put("fromDt", y + "-01-01");
            param.put("toDt", y + "-12-31");
        }
        ctx.setResult("attendList", rfc.selectAttendList(param));
        ctx.setResult("balance", rfc.selectBalance(user.getEmpNo(), param.getString("fromDt").substring(0, 4)));
    }

    /** /hr/attendSave.do (ajax) */
    public void attendSave(ErpContext ctx) throws Exception {
        DataMap param = ctx.getParam();
        param.put("pernr", ctx.getUser().getEmpNo());
        if (param.getString("begda").compareTo(param.getString("endda")) > 0) throw new ErpException("HR.E001");
        ctx.setResult("reqno", rfc.saveAttend(param));
        ctx.setMessage("HR.I001");
    }

    /** /hr/attendCancel.do (ajax) */
    public void attendCancel(ErpContext ctx) throws Exception {
        DataMap param = ctx.getParam();
        param.put("pernr", ctx.getUser().getEmpNo());
        rfc.cancelAttend(param);
        ctx.setMessage("HR.I002");
    }
}
