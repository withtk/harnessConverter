package com.erp.pm.command;

import com.erp.fw.command.AbstractCommand;
import com.erp.fw.context.ErpContext;
import com.erp.fw.dao.PageList;
import com.erp.fw.data.DataMap;
import com.erp.pm.service.EquipmentService;

/**
 * 설비 마스터 (메뉴 PM0101)
 */
public class EquipmentCommand extends AbstractCommand {

    private EquipmentService service = new EquipmentService();

    /** /pm/equipList.do → /pm/equip/equipList.jsp */
    public void equipList(ErpContext ctx) throws Exception {
        DataMap param = ctx.getParam();
        PageList list = service.getEquipList(param);
        ctx.setResult("equipList", list);
    }

    /** /pm/equipSave.do (ajax) — 신규면 설비번호 채번, 수정이면 이력 남김 */
    public void equipSave(ErpContext ctx) throws Exception {
        DataMap param = ctx.getParam();
        String equipNo = service.saveEquip(param);
        log.info("설비 저장: " + equipNo + " by " + param.getString("loginUserId"));
        ctx.setResult("equipNo", equipNo);
        ctx.setMessage("CM.I001"); // 저장되었습니다
    }
}
