package com.erp.fw.rfc;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.Iterator;
import java.util.List;
import java.util.Map;

import com.erp.fw.data.DataMap;

/**
 * RFC 입력값 묶음.
 *   imports    : IMPORTING 스칼라 (I_WERKS 등)
 *   structures : IMPORTING 구조체 (IS_HEADER 등) — 필드명 → 값
 *   tables     : TABLES 입력 (IT_ITEM 등) — 행 목록
 *   outTables  : 결과로 꺼낼 TABLES 이름 (ET_LIST 등). 지정 안 하면 RfcResult 에 안 담긴다.
 *
 * 필드명은 SAP 필드명(대문자) 그대로 쓴다. 화면 파라미터명 → SAP 필드명 변환은 각 RfcDao 책임.
 */
public class RfcParam {

    private final Map imports = new HashMap();
    private final Map structures = new HashMap();
    private final Map tables = new HashMap();
    private final List outTables = new ArrayList();
    private final List outStructures = new ArrayList();

    public RfcParam set(String name, Object value) {
        imports.put(name, value == null ? "" : value);
        return this;
    }

    /** 공장(I_WERKS)·사용자(I_UNAME) 공통 입력. 거의 모든 Z RFC 가 받는다 */
    public RfcParam setCommon(DataMap param) {
        set("I_WERKS", param.getString("plantCd"));
        set("I_UNAME", param.getString("loginUserId").toUpperCase());
        return this;
    }

    public RfcParam setStructure(String name, Map fields) {
        structures.put(name, fields);
        return this;
    }

    public RfcParam setStructureField(String name, String field, Object value) {
        Map s = (Map) structures.get(name);
        if (s == null) {
            s = new HashMap();
            structures.put(name, s);
        }
        s.put(field, value == null ? "" : value);
        return this;
    }

    public RfcParam addRow(String table, Map row) {
        List rows = (List) tables.get(table);
        if (rows == null) {
            rows = new ArrayList();
            tables.put(table, rows);
        }
        rows.add(row);
        return this;
    }

    public RfcParam out(String table) {
        outTables.add(table);
        return this;
    }

    public RfcParam outStructure(String name) {
        outStructures.add(name);
        return this;
    }

    public Map getImports() { return imports; }
    public Map getStructures() { return structures; }
    public Map getTables() { return tables; }
    public List getOutTables() { return outTables; }
    public List getOutStructures() { return outStructures; }

    public String toString() {
        StringBuffer sb = new StringBuffer();
        for (Iterator it = imports.entrySet().iterator(); it.hasNext();) {
            Map.Entry e = (Map.Entry) it.next();
            sb.append(e.getKey()).append('=').append(e.getValue()).append(' ');
        }
        for (Iterator it = tables.keySet().iterator(); it.hasNext();) {
            String t = (String) it.next();
            sb.append(t).append("[").append(((List) tables.get(t)).size()).append("] ");
        }
        return sb.toString();
    }
}
