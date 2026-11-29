package com.erp.cm.rfc;

import java.util.List;

import com.erp.fw.data.DataMap;
import com.erp.fw.rfc.BaseRfcDao;
import com.erp.fw.rfc.RfcParam;
import com.erp.fw.rfc.RfcResult;
import com.erp.fw.rfc.RfcUtil;

/** 공통 검색 팝업·코드용 RFC */
public class CommonRfcDao extends BaseRfcDao {

    /** Z_CM_CODE_LIST: 도메인 고정값 또는 사내 코드 테이블(ZCMT_CODE). ET_CODE(CODE, CODE_TEXT, SORT_SEQ) */
    public List selectSapCodeList(String domain) throws Exception {
        RfcParam p = new RfcParam()
                .set("I_DOMNAME", domain)
                .set("I_LANGU", "3")
                .out("ET_CODE");
        return call("Z_CM_CODE_LIST", p).getTable("ET_CODE");
    }

    /** Z_CM_MATERIAL_SEARCH: 자재 검색 팝업. 자재명은 *포함* 검색이라 앞뒤에 * 를 붙여 보낸다 */
    public List searchMaterial(DataMap param) throws Exception {
        String maktx = param.getString("maktx");
        RfcParam p = new RfcParam()
                .setCommon(param)
                .set("I_MATNR", RfcUtil.matnrIn(param.getString("matnr")))
                .set("I_MAKTX", maktx.length() == 0 ? "" : "*" + maktx + "*")
                .set("I_MTART", param.getString("mtart"))
                .set("I_MAXROWS", new Integer(200))
                .out("ET_MAT");
        return call("Z_CM_MATERIAL_SEARCH", p).getTable("ET_MAT");
    }

    /** Z_CM_VENDOR_SEARCH: 구매처 검색. ET_VENDOR(LIFNR, NAME1, STCD2 사업자번호, ORT01, TELF1) */
    public List searchVendor(DataMap param) throws Exception {
        RfcParam p = new RfcParam()
                .set("I_EKORG", param.getString("ekorg").length() == 0 ? "1000" : param.getString("ekorg"))
                .set("I_LIFNR", RfcUtil.lifnrIn(param.getString("lifnr")))
                .set("I_NAME1", param.getString("name1"))
                .set("I_STCD2", param.getString("bizNo").replaceAll("-", ""))
                .out("ET_VENDOR");
        return call("Z_CM_VENDOR_SEARCH", p).getTable("ET_VENDOR");
    }

    /** Z_CM_CUSTOMER_SEARCH: 판매처 검색. 영업조직(VKORG)/유통경로(VTWEG) 조건 필수 */
    public List searchCustomer(DataMap param) throws Exception {
        RfcParam p = new RfcParam()
                .set("I_VKORG", param.getString("vkorg"))
                .set("I_VTWEG", param.getString("vtweg").length() == 0 ? "10" : param.getString("vtweg"))
                .set("I_KUNNR", RfcUtil.kunnrIn(param.getString("kunnr")))
                .set("I_NAME1", param.getString("name1"))
                .out("ET_CUST");
        RfcResult r = call("Z_CM_CUSTOMER_SEARCH", p);
        return r.getTable("ET_CUST");
    }

    /** Z_CM_COSTCENTER_LIST: 원가센터. 경비 전표·예산 화면에서 공용 */
    public List selectCostCenterList(DataMap param) throws Exception {
        RfcParam p = new RfcParam()
                .set("I_KOKRS", "1000")
                .set("I_BUKRS", param.getString("bukrs"))
                .set("I_KOSTL", param.getString("kostl"))
                .set("I_DATAB", RfcUtil.toSapDate(com.erp.fw.util.DateUtil.today()))
                .out("ET_KOSTL");
        return call("Z_CM_COSTCENTER_LIST", p).getTable("ET_KOSTL");
    }
}
