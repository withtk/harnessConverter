package com.erp.pm.rfc;

import java.util.List;

import com.erp.fw.data.DataMap;
import com.erp.fw.rfc.BaseRfcDao;
import com.erp.fw.rfc.RfcParam;
import com.erp.fw.rfc.RfcUtil;

/**
 * PM 은 웹 DB(PM_EQUIP_M, PM_WO_H) 가 원본이었는데, 2016 년부터 SAP PM 과 이중 관리.
 *   Z_PM_EQUIP_LIST     SAP 설비마스터(EQUI) → 웹 DB 로 동기화
 *   Z_PM_NOTIF_CREATE   웹 작업지시 등록 시 SAP 통지(QMEL) 생성 → 통지번호를 PM_WO_H.SAP_QMNUM 에 저장
 *   Z_PM_NOTIF_CLOSE    작업 완료 시 통지 종료
 */
public class PmRfcDao extends BaseRfcDao {

    /** ET_EQUI(EQUNR, EQKTX, EQTYP, TPLNR 기능위치, PLTXT, INBDT 가동일, ABCKZ 중요도, KOSTL, INGRP 계획자그룹, STAT) */
    public List selectSapEquipList(DataMap param) throws Exception {
        RfcParam p = new RfcParam()
                .setCommon(param)
                .set("I_CHANGED_SINCE", RfcUtil.toSapDate(param.getString("changedSince")))
                .out("ET_EQUI");
        return call("Z_PM_EQUIP_LIST", p).getTable("ET_EQUI");
    }

    public String createNotification(DataMap wo) throws Exception {
        RfcParam p = new RfcParam()
                .setCommon(wo)
                .setStructureField("IS_NOTIF", "QMART", "M2")                  // 고장 통지
                .setStructureField("IS_NOTIF", "EQUNR", RfcUtil.alphaIn(wo.getString("sapEqunr"), 18))
                .setStructureField("IS_NOTIF", "QMTXT", wo.getString("title"))
                .setStructureField("IS_NOTIF", "STRMN", RfcUtil.toSapDate(wo.getString("planDt")))
                .setStructureField("IS_NOTIF", "ZWEB_WONO", wo.getString("woNo"));
        return call("Z_PM_NOTIF_CREATE", p).getString("E_QMNUM");
    }

    public void closeNotification(String qmnum, DataMap param) throws Exception {
        RfcParam p = new RfcParam()
                .setCommon(param)
                .set("I_QMNUM", RfcUtil.alphaIn(qmnum, 12))
                .set("I_REFDATE", RfcUtil.toSapDate(com.erp.fw.util.DateUtil.today()));
        call("Z_PM_NOTIF_CLOSE", p);
    }
}
