package com.erp.fw.tag;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import javax.servlet.jsp.JspException;
import javax.servlet.jsp.JspWriter;
import javax.servlet.jsp.tagext.TagSupport;

import com.erp.cm.rfc.CommonRfcDao;
import com.erp.fw.data.DataMap;

/**
 * <erp:sapCodeSelect domain="ZSD_AUART" name="auart" selected="..." all="Y"/>
 * SAP 도메인 고정값/검색도움말을 Z_CM_CODE_LIST 로 읽어 select 로 그린다.
 * 같은 domain 은 WAS 메모리에 1시간 캐시 (태그 렌더링마다 RFC 를 치면 화면이 느려서).
 */
public class SapCodeSelectTag extends TagSupport {

    private static final Map cache = new HashMap();
    private static final Map cacheTime = new HashMap();
    private static final long TTL = 60 * 60 * 1000L;

    private String domain;
    private String name;
    private String selected;
    private String all;
    private String onchange;

    public void setDomain(String v) { domain = v; }
    public void setName(String v) { name = v; }
    public void setSelected(String v) { selected = v; }
    public void setAll(String v) { all = v; }
    public void setOnchange(String v) { onchange = v; }

    public int doStartTag() throws JspException {
        try {
            List codes = getCodes(domain);
            JspWriter out = pageContext.getOut();
            out.print("<select name=\"" + name + "\"" + (onchange == null ? "" : " onchange=\"" + onchange + "\"") + ">");
            if ("Y".equals(all)) out.print("<option value=\"\">전체</option>");
            for (int i = 0; i < codes.size(); i++) {
                DataMap c = (DataMap) codes.get(i);
                String v = c.getString("CODE");
                out.print("<option value=\"" + v + "\"" + (v.equals(selected) ? " selected" : "") + ">"
                        + c.getString("CODE_TEXT") + "</option>");
            }
            out.print("</select>");
        } catch (Exception e) {
            throw new JspException(e);
        }
        return SKIP_BODY;
    }

    private static synchronized List getCodes(String domain) throws Exception {
        Long t = (Long) cacheTime.get(domain);
        if (t != null && System.currentTimeMillis() - t.longValue() < TTL) return (List) cache.get(domain);
        List codes = new CommonRfcDao().selectSapCodeList(domain);
        cache.put(domain, codes);
        cacheTime.put(domain, new Long(System.currentTimeMillis()));
        return codes;
    }
}
