package com.erp.sd.service;

import java.util.ArrayList;
import java.util.List;

import com.erp.fw.context.ErpException;
import com.erp.fw.dao.PageList;
import com.erp.fw.data.DataMap;
import com.erp.fw.rfc.RfcResult;
import com.erp.sd.rfc.CustomerRfcDao;
import com.erp.sd.rfc.SalesOrderRfcDao;

public class SalesOrderService {

    private SalesOrderRfcDao soRfc = new SalesOrderRfcDao();
    private CustomerRfcDao custRfc = new CustomerRfcDao();

    public PageList getSoList(DataMap param) throws Exception {
        return soRfc.selectSoList(param);
    }

    public RfcResult getSo(DataMap param) throws Exception {
        return soRfc.selectSo(param);
    }

    /** 신규/변경 분기. 수주보류(AUFSD) 거래처면 등록 불가 — SAP 에서는 W 로만 나와서 웹에서 막는다 */
    public String saveSo(DataMap param) throws Exception {
        List items = toItems(param);
        if (items.size() == 0) throw new ErpException("SD.E001"); // 품목을 입력하세요

        if (param.getString("vbeln").length() == 0) {
            RfcResult cust = custRfc.selectCustomer(param);
            if (cust.getStructure("ES_CUST").getString("AUFSD").length() > 0) {
                throw new ErpException("SD.E002"); // 수주보류 거래처입니다
            }
            return soRfc.createSo(param, items);
        }
        soRfc.changeSo(param, items);
        return param.getString("vbeln");
    }

    public void deleteSo(DataMap param) throws Exception {
        RfcResult so = soRfc.selectSo(param);
        List items = so.getTable("ET_ITEM");
        boolean anyDelivered = false;
        for (int i = 0; i < items.size(); i++) {
            String lfsta = ((DataMap) items.get(i)).getString("LFSTA");
            if ("B".equals(lfsta) || "C".equals(lfsta)) anyDelivered = true;
        }
        if (!anyDelivered) {
            soRfc.deleteSo(param);
            return;
        }
        // 납품된 품목이 있으면 삭제 불가 → 미납품 품목만 거부사유 Z9(고객취소)
        List open = new ArrayList();
        for (int i = 0; i < items.size(); i++) {
            DataMap it = (DataMap) items.get(i);
            if ("A".equals(it.getString("LFSTA")) && it.getString("ABGRU").length() == 0) open.add(it.getString("POSNR"));
        }
        soRfc.rejectItems(param, (String[]) open.toArray(new String[0]), "Z9");
    }

    public RfcResult simulate(DataMap param) throws Exception {
        return soRfc.simulate(param, toItems(param));
    }

    private List toItems(DataMap param) {
        String[] posnr = param.getArray("posnr");
        String[] updkz = param.getArray("updkz");
        String[] matnr = param.getArray("matnr");
        String[] kwmeng = param.getArray("kwmeng");
        String[] vrkme = param.getArray("vrkme");
        String[] netpr = param.getArray("netpr");
        String[] werks = param.getArray("werks");
        String[] lgort = param.getArray("lgort");
        List list = new ArrayList();
        for (int i = 0; i < matnr.length; i++) {
            if (matnr[i].length() == 0) continue;
            DataMap it = new DataMap();
            it.put("posnr", posnr.length > i ? posnr[i] : "");
            it.put("updkz", updkz.length > i && updkz[i].length() > 0 ? updkz[i] : "I");
            it.put("matnr", matnr[i]);
            it.put("kwmeng", kwmeng[i]);
            it.put("vrkme", vrkme[i]);
            it.put("netpr", netpr.length > i ? netpr[i] : "");
            it.put("werks", werks.length > i && werks[i].length() > 0 ? werks[i] : param.getString("plantCd"));
            it.put("lgort", lgort.length > i ? lgort[i] : "");
            list.add(it);
        }
        return list;
    }
}
