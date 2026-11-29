package com.erp.fw.rfc.jco3;

import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.Map;

import com.erp.fw.data.DataMap;
import com.erp.fw.rfc.RfcException;
import com.sap.conn.jco.AbapException;
import com.sap.conn.jco.JCoContext;
import com.sap.conn.jco.JCoDestination;
import com.sap.conn.jco.JCoDestinationManager;
import com.sap.conn.jco.JCoException;
import com.sap.conn.jco.JCoFunction;
import com.sap.conn.jco.JCoParameterList;
import com.sap.conn.jco.JCoStructure;
import com.sap.conn.jco.JCoTable;

/**
 * JCo 3 실행기. 2019년 HR 포털 재구축 때 들어온 것으로, HR 모듈만 이걸 쓴다 (나머지는 JCo 2 BaseRfcDao).
 * destination 은 ERP_HR.jcoDestination 파일 (WAS 기동 디렉터리) 에서 읽는다 — HR 은 별도 SAP 클라이언트(300).
 *
 * 사용:
 *   Map imp = ...; imp.put("I_PERNR", pernr);
 *   DataMap out = JCo3Executor.execute("Z_HR_ATTEND_LIST", imp, null, new String[]{"ET_LIST"});
 *   List rows = (List) out.get("ET_LIST");
 */
public class JCo3Executor {

    public static final String DEST = "ERP_HR";

    public static DataMap execute(String fnName, Map imports, Map inTables, String[] outTables) throws RfcException {
        try {
            JCoDestination dest = JCoDestinationManager.getDestination(DEST);
            JCoFunction fn = dest.getRepository().getFunction(fnName);
            if (fn == null) throw new RfcException("CM.E901", fnName);

            if (imports != null) {
                JCoParameterList ip = fn.getImportParameterList();
                for (Iterator it = imports.entrySet().iterator(); it.hasNext();) {
                    Map.Entry e = (Map.Entry) it.next();
                    if (e.getValue() instanceof Map) {
                        JCoStructure s = ip.getStructure((String) e.getKey());
                        for (Iterator f = ((Map) e.getValue()).entrySet().iterator(); f.hasNext();) {
                            Map.Entry fe = (Map.Entry) f.next();
                            s.setValue((String) fe.getKey(), fe.getValue());
                        }
                    } else {
                        ip.setValue((String) e.getKey(), e.getValue());
                    }
                }
            }
            if (inTables != null) {
                for (Iterator it = inTables.entrySet().iterator(); it.hasNext();) {
                    Map.Entry e = (Map.Entry) it.next();
                    JCoTable t = fn.getTableParameterList().getTable((String) e.getKey());
                    for (Iterator r = ((List) e.getValue()).iterator(); r.hasNext();) {
                        Map row = (Map) r.next();
                        t.appendRow();
                        for (Iterator f = row.entrySet().iterator(); f.hasNext();) {
                            Map.Entry fe = (Map.Entry) f.next();
                            t.setValue((String) fe.getKey(), fe.getValue());
                        }
                    }
                }
            }

            fn.execute(dest);

            DataMap out = new DataMap();
            JCoParameterList ep = fn.getExportParameterList();
            if (ep != null) {
                for (int i = 0; i < ep.getFieldCount(); i++) {
                    if (!ep.getMetaData().isStructure(i) && !ep.getMetaData().isTable(i)) {
                        out.put(ep.getMetaData().getName(i), ep.getString(i));
                    }
                }
                if ("E".equals(out.getString("E_TYPE"))) {
                    throw new RfcException("CM.E902", out.getString("E_MESSAGE"));
                }
            }
            if (outTables != null) {
                for (int i = 0; i < outTables.length; i++) {
                    JCoTable t = fn.getTableParameterList().getTable(outTables[i]);
                    List rows = new ArrayList();
                    for (int r = 0; r < t.getNumRows(); r++) {
                        t.setRow(r);
                        DataMap m = new DataMap();
                        for (int c = 0; c < t.getMetaData().getFieldCount(); c++) {
                            m.put(t.getMetaData().getName(c), t.getString(c).trim());
                        }
                        rows.add(m);
                    }
                    out.put(outTables[i], rows);
                }
            }
            return out;
        } catch (AbapException e) {
            throw new RfcException("SAP." + e.getKey(), e.getMessage());
        } catch (JCoException e) {
            throw new RfcException("CM.E900", e.getMessage());
        }
    }

    /** stateful 묶음 (여러 RFC + Z_HR_COMMIT). HR 쪽 Z RFC 는 내부에서 COMMIT 안 함 */
    public static void begin() throws JCoException {
        JCoContext.begin(JCoDestinationManager.getDestination(DEST));
    }

    public static void end() {
        try {
            JCoContext.end(JCoDestinationManager.getDestination(DEST));
        } catch (JCoException ignore) {
        }
    }
}
