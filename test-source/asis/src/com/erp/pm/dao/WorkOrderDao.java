package com.erp.pm.dao;

import java.util.List;

import com.erp.fw.dao.BaseDao;
import com.erp.fw.data.DataMap;

/** SQL: WEB-INF/sqlmap/pm/WorkOrder.xml (namespace pm.workorder) */
public class WorkOrderDao extends BaseDao {

    public List selectWoList(DataMap param) throws Exception {
        return queryForList("pm.workorder.selectWoList", param);
    }

    public DataMap selectWo(DataMap param) throws Exception {
        return (DataMap) queryForObject("pm.workorder.selectWo", param);
    }

    public String insertWoHeader(DataMap param) throws Exception {
        return (String) insert("pm.workorder.insertWoHeader", param);
    }

    public void insertWoPart(DataMap item) throws Exception {
        insert("pm.workorder.insertWoPart", item);
    }

    public int updateWoComplete(DataMap param) throws Exception {
        return update("pm.workorder.updateWoComplete", param);
    }
}
