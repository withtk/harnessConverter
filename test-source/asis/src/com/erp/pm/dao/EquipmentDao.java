package com.erp.pm.dao;

import java.util.List;

import com.erp.fw.dao.BaseDao;
import com.erp.fw.dao.PageList;
import com.erp.fw.data.DataMap;

/** SQL: WEB-INF/sqlmap/pm/Equipment.xml (namespace pm.equipment) */
public class EquipmentDao extends BaseDao {

    private static final String NS = "pm.equipment.";

    public PageList selectEquipList(DataMap param) throws Exception {
        return queryForPage(NS + "selectEquipList", param);
    }

    /** 설비 검색 팝업용 (페이징 없음, 최대 100건) */
    public List selectEquipPopList(DataMap param) throws Exception {
        return queryForList(NS + "selectEquipPopList", param);
    }

    public DataMap selectEquip(DataMap param) throws Exception {
        return (DataMap) queryForObject(NS + "selectEquip", param);
    }

    public String insertEquip(DataMap param) throws Exception {
        return (String) insert(NS + "insertEquip", param);
    }

    public int updateEquip(DataMap param) throws Exception {
        return update(NS + "updateEquip", param);
    }

    public int updateEquipStatus(DataMap param) throws Exception {
        return update(NS + "updateEquipStatus", param);
    }

    public void insertEquipHist(DataMap param) throws Exception {
        insert(NS + "insertEquipHist", param);
    }

    /** SAP 설비번호(EQUNR)로 웹 설비 찾기 — EquipSyncCommand */
    public DataMap selectEquipBySapNo(DataMap param) throws Exception {
        return (DataMap) queryForObject(NS + "selectEquipBySapNo", param);
    }

    /** SAP 설비 → 웹 DB MERGE (없으면 채번 INSERT) */
    public int mergeEquipFromSap(DataMap param) throws Exception {
        return update(NS + "mergeEquipFromSap", param);
    }
}
