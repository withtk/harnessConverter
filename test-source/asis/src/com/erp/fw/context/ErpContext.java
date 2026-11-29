package com.erp.fw.context;

import java.io.IOException;
import java.util.HashMap;
import java.util.Map;

import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;

import com.erp.fw.command.CommandMapping;
import com.erp.fw.data.DataMap;
import com.erp.fw.util.JsonUtil;
import com.erp.fw.util.MessageUtil;

/**
 * Command 메서드가 받는 유일한 인자. 요청 파라미터(DataMap), 로그인 사용자, 결과 전달을 묶는다.
 * - setResult(key, v): 화면이면 request attribute, ajax 면 JSON 응답 필드가 된다.
 * - setMessage(code): 메시지 코드(MessageUtil) → 화면 _msg
 */
public class ErpContext {

    public static final String SESSION_USER = "ERP_USER";

    private final HttpServletRequest req;
    private final HttpServletResponse res;
    private final DataMap param;
    private final boolean ajax;
    private final Map json = new HashMap();
    private String forward;

    public ErpContext(HttpServletRequest req, HttpServletResponse res, CommandMapping m) {
        this.req = req;
        this.res = res;
        this.param = DataMap.fromRequest(req);
        this.ajax = "ajax".equals(m.getType()) || "Y".equals(req.getParameter("_ajax"));
        UserInfo user = getUser();
        if (user != null) {
            // 모든 쿼리에서 공장코드·사용자ID 를 쓰므로 미리 넣어 둔다
            param.put("plantCd", user.getPlantCd());
            param.put("loginUserId", user.getUserId());
        }
    }

    public DataMap getParam() { return param; }

    public UserInfo getUser() {
        return (UserInfo) req.getSession().getAttribute(SESSION_USER);
    }

    public void setResult(String key, Object value) {
        if (ajax) json.put(key, value);
        else req.setAttribute(key, value);
    }

    public void setMessage(String code) {
        setResult("_msg", MessageUtil.get(code));
    }

    public void setForward(String forward) { this.forward = forward; }
    public String getForward() { return forward; }
    public boolean isAjax() { return ajax; }
    public HttpServletRequest getRequest() { return req; }

    public void writeJson() throws IOException {
        json.put("_status", "OK");
        res.setContentType("application/json; charset=UTF-8");
        res.getWriter().write(JsonUtil.toJson(json));
    }

    public void writeError(Throwable e) throws IOException {
        Map err = new HashMap();
        err.put("_status", "ERROR");
        err.put("_msg", e instanceof ErpException ? MessageUtil.get(((ErpException) e).getCode()) : MessageUtil.get("CM.E999"));
        res.setContentType("application/json; charset=UTF-8");
        res.getWriter().write(JsonUtil.toJson(err));
    }
}
