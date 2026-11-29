package com.erp.fw.data;

import java.util.Enumeration;
import java.util.HashMap;

import javax.servlet.http.HttpServletRequest;

/**
 * 파라미터·조회 결과 공용 맵. iBatis resultClass 로도 쓰이므로 조회 결과 키는 컬럼명(대문자) 그대로다.
 * 같은 이름의 파라미터가 여러 개면 String[] 로 담는다 (getArray).
 */
public class DataMap extends HashMap {

    public static DataMap fromRequest(HttpServletRequest req) {
        DataMap m = new DataMap();
        for (Enumeration e = req.getParameterNames(); e.hasMoreElements();) {
            String name = (String) e.nextElement();
            String[] values = req.getParameterValues(name);
            if (name.endsWith("[]")) {
                m.put(name.substring(0, name.length() - 2), values);
            } else {
                m.put(name, values.length == 1 ? values[0] : (Object) values);
            }
        }
        return m;
    }

    public String getString(String key) {
        Object v = get(key);
        if (v == null) return "";
        if (v instanceof String[]) return ((String[]) v).length > 0 ? ((String[]) v)[0] : "";
        return v.toString();
    }

    public int getInt(String key) {
        String s = getString(key).replaceAll(",", "");
        return s.length() == 0 ? 0 : Integer.parseInt(s);
    }

    public String[] getArray(String key) {
        Object v = get(key);
        if (v == null) return new String[0];
        if (v instanceof String[]) return (String[]) v;
        return new String[] { v.toString() };
    }
}
