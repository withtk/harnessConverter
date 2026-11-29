package com.erp.fw.rfc;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import com.erp.fw.data.DataMap;

/**
 * RFC 결과.
 *   exports : EXPORTING 스칼라 (E_VBELN, E_SUBRC ...)
 *   structs : EXPORTING 구조체 (ES_HEADER ...) → DataMap
 *   tables  : RfcParam.out() 으로 지정한 TABLES → List<DataMap>
 * 키는 SAP 필드명(대문자) 그대로. JSP 에서도 row.getString("MATNR") 처럼 SAP 필드명으로 꺼낸다.
 */
public class RfcResult {

    private final DataMap exports = new DataMap();
    private final Map structs = new HashMap();
    private final Map tables = new HashMap();

    /** RETURN/ET_RETURN 의 TYPE (S/W/I/E/A). 여러 건이면 가장 심각한 것 */
    private String returnType = "S";
    private String returnMessage = "";
    private List returnMessages = new ArrayList();

    public DataMap getExports() { return exports; }

    public String getString(String name) { return exports.getString(name); }

    public DataMap getStructure(String name) {
        DataMap m = (DataMap) structs.get(name);
        return m == null ? new DataMap() : m;
    }

    public void putStructure(String name, DataMap m) { structs.put(name, m); }

    public List getTable(String name) {
        List l = (List) tables.get(name);
        return l == null ? new ArrayList() : l;
    }

    public void putTable(String name, List rows) { tables.put(name, rows); }

    public String getReturnType() { return returnType; }
    public void setReturnType(String t) { returnType = t; }
    public String getReturnMessage() { return returnMessage; }
    public void setReturnMessage(String m) { returnMessage = m; }
    public List getReturnMessages() { return returnMessages; }

    public boolean isError() {
        return "E".equals(returnType) || "A".equals(returnType);
    }
}
