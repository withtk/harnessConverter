package com.erp.pm.command;

import java.util.List;

import com.erp.fw.command.AbstractCommand;
import com.erp.fw.context.ErpContext;
import com.erp.fw.context.ErpException;
import com.erp.fw.data.DataMap;
import com.erp.pm.dao.EquipmentDao;
import com.erp.pm.dao.WorkOrderDao;
import com.ibatis.sqlmap.client.SqlMapClient;

/**
 * 작업지시 (메뉴 PM0201)
 * ※ 초기 개발분이라 Service 없이 Command 에서 DAO·트랜잭션을 직접 다룬다.
 */
public class WorkOrderCommand extends AbstractCommand {

    private WorkOrderDao woDao = new WorkOrderDao();
    private EquipmentDao equipDao = new EquipmentDao();

    /** /pm/woList.do → /pm/wo/woList.jsp */
    public void woList(ErpContext ctx) throws Exception {
        DataMap param = ctx.getParam();
        if (param.getString("fromDt").length() == 0) {
            param.put("fromDt", com.erp.fw.util.DateUtil.addMonth(com.erp.fw.util.DateUtil.today(), -1));
            param.put("toDt", com.erp.fw.util.DateUtil.today());
        }
        ctx.setResult("woList", woDao.selectWoList(param));
    }

    /** /pm/woRegistForm.do → /pm/wo/woRegist.jsp. equipNo 가 넘어오면 설비 정보를 미리 채운다 */
    public void woRegistForm(ErpContext ctx) throws Exception {
        DataMap param = ctx.getParam();
        if (param.getString("equipNo").length() > 0) {
            ctx.setResult("equip", equipDao.selectEquip(param));
        }
    }

    /**
     * /pm/woRegist.do → redirect:/pm/woList.do
     * 헤더 1건 + 소요부품(partCd[], partQty[]) N건 + 설비상태 '정비중(30)' 변경을 한 트랜잭션으로.
     */
    public void woRegist(ErpContext ctx) throws Exception {
        DataMap param = ctx.getParam();
        String[] partCds = param.getArray("partCd");
        String[] partQtys = param.getArray("partQty");

        SqlMapClient sm = woDao.getSqlMapClient();
        try {
            sm.startTransaction();
            String woNo = woDao.insertWoHeader(param);
            for (int i = 0; i < partCds.length; i++) {
                if (partCds[i] == null || partCds[i].length() == 0) continue;
                DataMap item = new DataMap();
                item.put("woNo", woNo);
                item.put("seq", new Integer(i + 1));
                item.put("partCd", partCds[i]);
                item.put("partQty", partQtys[i]);
                item.put("loginUserId", param.getString("loginUserId"));
                woDao.insertWoPart(item);
            }
            param.put("statusCd", "30");
            equipDao.updateEquipStatus(param);
            sm.commitTransaction();
        } finally {
            sm.endTransaction();
        }
    }

    /** /pm/woComplete.do (ajax) — 완료 처리 + 설비상태 '가동(10)' 복귀 */
    public void woComplete(ErpContext ctx) throws Exception {
        DataMap param = ctx.getParam();
        DataMap wo = woDao.selectWo(param);
        if (wo == null) throw new ErpException("PM.E002"); // 작업지시가 없습니다
        if (!"20".equals(wo.getString("WO_STATUS_CD"))) throw new ErpException("PM.E003"); // 진행중인 건만 완료할 수 있습니다

        SqlMapClient sm = woDao.getSqlMapClient();
        try {
            sm.startTransaction();
            woDao.updateWoComplete(param);
            param.put("equipNo", wo.getString("EQUIP_NO"));
            param.put("statusCd", "10");
            equipDao.updateEquipStatus(param);
            sm.commitTransaction();
        } finally {
            sm.endTransaction();
        }
        ctx.setMessage("PM.I001"); // 작업이 완료 처리되었습니다
    }
}
