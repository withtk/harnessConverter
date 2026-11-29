package com.erp.fw.command;

import org.apache.log4j.Logger;

import com.erp.fw.context.ErpContext;
import com.erp.fw.context.ErpException;
import com.erp.fw.context.UserInfo;
import com.erp.fw.util.AuthUtil;

/**
 * 모든 업무 Command 의 부모. 액션 메서드 시그니처는 반드시
 *   public void xxx(ErpContext ctx) throws Exception
 * 이고 command-*.xml 의 method 속성과 이름이 같아야 한다.
 */
public abstract class AbstractCommand {

    protected final Logger log = Logger.getLogger(getClass());

    /** 액션 실행 전 공통 처리: 메뉴 권한 체크 */
    public void before(ErpContext ctx) throws Exception {
        String menuId = ctx.getParam().getString("_menuId");
        UserInfo user = ctx.getUser();
        if (menuId.length() > 0 && !AuthUtil.hasMenuAuth(user, menuId)) {
            throw new ErpException("CM.E403");
        }
    }
}
