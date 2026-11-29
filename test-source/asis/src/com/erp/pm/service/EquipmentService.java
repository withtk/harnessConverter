package com.erp.pm.service;

import com.erp.fw.dao.PageList;
import com.erp.fw.data.DataMap;
import com.erp.pm.dao.EquipmentDao;
import com.ibatis.sqlmap.client.SqlMapClient;

public class EquipmentService {

    private EquipmentDao dao = new EquipmentDao();

    public PageList getEquipList(DataMap param) throws Exception {
        return dao.selectEquipList(param);
    }

    /** 설비 저장. equipNo 가 없으면 신규(채번), 있으면 수정. 어느 쪽이든 PM_EQUIP_HIST 에 이력을 쌓는다 */
    public String saveEquip(DataMap param) throws Exception {
        SqlMapClient sm = dao.getSqlMapClient();
        try {
            sm.startTransaction();
            String equipNo = param.getString("equipNo");
            if (equipNo.length() == 0) {
                equipNo = dao.insertEquip(param);
                param.put("equipNo", equipNo);
                param.put("histType", "C");
            } else {
                dao.updateEquip(param);
                param.put("histType", "U");
            }
            dao.insertEquipHist(param);
            sm.commitTransaction();
            return equipNo;
        } finally {
            sm.endTransaction();
        }
    }
}
