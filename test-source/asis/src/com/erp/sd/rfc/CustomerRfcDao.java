package com.erp.sd.rfc;

import com.erp.fw.dao.PageList;
import com.erp.fw.data.DataMap;
import com.erp.fw.rfc.BaseRfcDao;
import com.erp.fw.rfc.RfcParam;
import com.erp.fw.rfc.RfcResult;
import com.erp.fw.rfc.RfcUtil;

/** 거래처(판매처) — 조회 + 영업 담당자·여신 메모 같은 사내 Z 테이블(ZSDT_CUST_EXT) 수정 */
public class CustomerRfcDao extends BaseRfcDao {

    /** Z_SD_CUSTOMER_LIST → ET_LIST(KUNNR, NAME1, STCD2, ORT01, STRAS, TELF1, KLIMK 여신한도, SKFOR 미수, ZZSALES_EMP, ZZSALES_EMP_NM, AUFSD 수주보류) */
    public PageList selectCustomerList(DataMap param) throws Exception {
        RfcParam p = new RfcParam()
                .set("I_VKORG", param.getString("vkorg"))
                .set("I_KUNNR", RfcUtil.kunnrIn(param.getString("kunnr")))
                .set("I_NAME1", param.getString("name1"))
                .set("I_ZZSALES_EMP", param.getString("salesEmp"))
                .set("I_WITH_CREDIT", "X")
                .out("ET_LIST");
        return toPageList(call("Z_SD_CUSTOMER_LIST", p).getTable("ET_LIST"), param);
    }

    public RfcResult selectCustomer(DataMap param) throws Exception {
        RfcParam p = new RfcParam()
                .set("I_KUNNR", RfcUtil.kunnrIn(param.getString("kunnr")))
                .set("I_VKORG", param.getString("vkorg"))
                .outStructure("ES_CUST")
                .out("ET_CONTACT");
        return call("Z_SD_CUSTOMER_DETAIL", p);
    }

    /** Z_SD_CUSTOMER_EXT_SAVE: 영업담당·메모·담당자 연락처(IT_CONTACT, UPDKZ) */
    public void saveCustomerExt(DataMap param, java.util.List contacts) throws Exception {
        RfcParam p = new RfcParam()
                .set("I_KUNNR", RfcUtil.kunnrIn(param.getString("kunnr")))
                .set("I_VKORG", param.getString("vkorg"))
                .setStructureField("IS_EXT", "ZZSALES_EMP", param.getString("salesEmp"))
                .setStructureField("IS_EXT", "ZZMEMO", param.getString("memo"))
                .setStructureField("IS_EXT", "ZZGRADE", param.getString("grade"))
                .set("I_UNAME", param.getString("loginUserId").toUpperCase());
        for (int i = 0; i < contacts.size(); i++) {
            p.addRow("IT_CONTACT", (java.util.Map) contacts.get(i));
        }
        call("Z_SD_CUSTOMER_EXT_SAVE", p);
    }
}
