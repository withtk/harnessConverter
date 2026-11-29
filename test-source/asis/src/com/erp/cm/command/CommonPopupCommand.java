package com.erp.cm.command;

import java.util.List;

import com.erp.cm.rfc.CommonRfcDao;
import com.erp.fw.command.AbstractCommand;
import com.erp.fw.context.ErpContext;
import com.erp.fw.dao.BaseDao;
import com.erp.fw.data.DataMap;

/** 공통 검색 팝업 (메뉴 권한 체크 없음) */
public class CommonPopupCommand extends AbstractCommand {

    private CommonRfcDao rfc = new CommonRfcDao();

    /** /cm/materialSearchPop.do → /cm/popup/materialSearchPop.jsp. 첫 진입은 조회 없이 즐겨찾기만 (DB) */
    public void materialSearchPop(ErpContext ctx) throws Exception {
        DataMap param = ctx.getParam();
        if ("Y".equals(param.getString("searchYn"))) {
            ctx.setResult("matList", rfc.searchMaterial(param));
        } else {
            ctx.setResult("favList", new FavoriteDao().selectFavorite(param));
        }
    }

    /** /cm/vendorSearchPop.do */
    public void vendorSearchPop(ErpContext ctx) throws Exception {
        DataMap param = ctx.getParam();
        if ("Y".equals(param.getString("searchYn"))) {
            ctx.setResult("vendorList", rfc.searchVendor(param));
        }
    }

    /** /cm/customerSearch.do (ajax) — 수주 등록 화면의 판매처 자동완성 */
    public void customerSearch(ErpContext ctx) throws Exception {
        List list = rfc.searchCustomer(ctx.getParam());
        ctx.setResult("custList", list);
    }

    /** /cm/costCenterList.do (ajax) */
    public void costCenterList(ErpContext ctx) throws Exception {
        ctx.setResult("kostlList", rfc.selectCostCenterList(ctx.getParam()));
    }

    /** 즐겨찾기만 DB */
    static class FavoriteDao extends BaseDao {
        List selectFavorite(DataMap p) throws Exception {
            return queryForList("cm.rfclog.selectFavoriteMatnr", p);
        }
    }
}
