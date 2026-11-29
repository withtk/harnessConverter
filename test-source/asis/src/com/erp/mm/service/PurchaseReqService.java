package com.erp.mm.service;

import java.util.ArrayList;
import java.util.List;

import com.erp.fw.context.ErpException;
import com.erp.fw.dao.PageList;
import com.erp.fw.data.DataMap;
import com.erp.fw.rfc.RfcResult;
import com.erp.mm.rfc.MaterialRfcDao;
import com.erp.mm.rfc.PurchaseReqRfcDao;

public class PurchaseReqService {

    private PurchaseReqRfcDao prRfc = new PurchaseReqRfcDao();
    private MaterialRfcDao matRfc = new MaterialRfcDao();

    public PageList getPrList(DataMap param) throws Exception {
        return prRfc.selectPrList(param);
    }

    public RfcResult getPr(DataMap param) throws Exception {
        return prRfc.selectPr(param);
    }

    /**
     * 화면 배열 파라미터(matnr[], menge[] ...) → 품목 목록. 행 상태(rowStatus[]) I/U/D, 빈 행은 건너뜀.
     * 수정 모드에서는 SAP 상태가 10(작성) 일 때만 저장 가능 — SAP 에서도 막지만 메시지가 영문이라 먼저 체크.
     */
    public String savePr(DataMap param) throws Exception {
        if (param.getString("banfn").length() > 0) {
            RfcResult cur = prRfc.selectPr(param);
            if (!"10".equals(cur.getStructure("ES_HEADER").getString("ZSTATUS"))) {
                throw new ErpException("MM.E011"); // 작성 상태에서만 수정할 수 있습니다
            }
        }

        String[] matnr = param.getArray("matnr");
        String[] menge = param.getArray("menge");
        String[] meins = param.getArray("meins");
        String[] lfdat = param.getArray("lfdat");
        String[] preis = param.getArray("preis");
        String[] lgort = param.getArray("lgort");
        String[] lifnr = param.getArray("lifnr");
        String[] bnfpo = param.getArray("bnfpo");
        String[] rowStatus = param.getArray("rowStatus");

        List items = new ArrayList();
        for (int i = 0; i < matnr.length; i++) {
            if (matnr[i] == null || matnr[i].length() == 0) continue;
            DataMap it = new DataMap();
            it.put("bnfpo", bnfpo.length > i ? bnfpo[i] : "");
            it.put("updkz", rowStatus.length > i && rowStatus[i].length() > 0 ? rowStatus[i] : "I");
            it.put("matnr", matnr[i]);
            it.put("menge", menge[i]);
            it.put("meins", meins[i]);
            it.put("lfdat", lfdat[i]);
            it.put("preis", preis[i]);
            it.put("lgort", lgort[i]);
            it.put("lifnr", lifnr.length > i ? lifnr[i] : "");
            items.add(it);
        }
        if (items.size() == 0) throw new ErpException("MM.E010"); // 품목을 1건 이상 입력하세요
        return prRfc.savePr(param, items);
    }

    public void deletePr(DataMap param) throws Exception {
        prRfc.deletePr(param);
    }

    /** 저장 후 바로 상신. 저장은 SAP 에서 이미 COMMIT 되므로 상신이 실패해도 저장은 남는다 (화면에 안내) */
    public String saveAndRequest(DataMap param) throws Exception {
        String banfn = savePr(param);
        param.put("banfn", banfn);
        return prRfc.requestApproval(param);
    }

    public String checkStock(DataMap param) throws Exception {
        return matRfc.getAvailableQty(param.getString("plantCd"), param.getString("matnr"), param.getString("meins"));
    }
}
