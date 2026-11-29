package com.erp.fw.rfc;

import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.Map;

import org.apache.log4j.Logger;

import com.erp.fw.dao.PageList;
import com.erp.fw.data.DataMap;
import com.sap.mw.jco.JCO;

/**
 * 모든 *RfcDao 의 부모. SAP 업무 데이터는 DB 가 아니라 전부 RFC 로 읽고 쓴다.
 *
 *   call(fn, p)            : 조회/단건 처리. 커넥션 하나 빌려 실행 후 반납.
 *   callAndCommit(fn, p)   : 표준 BAPI 용. 같은 커넥션으로 BAPI_TRANSACTION_COMMIT(WAIT=X) 까지.
 *                            RETURN 에 E/A 가 있으면 BAPI_TRANSACTION_ROLLBACK 후 RfcException.
 *   beginUnit()/commitUnit()/rollbackUnit() : BAPI 여러 개를 한 LUW 로 묶을 때 (ThreadLocal 커넥션)
 *
 * RETURN 처리 규칙 (사내 Z RFC 표준):
 *   - EXPORT  E_RETURN(BAPIRET2) 또는 E_TYPE/E_MESSAGE  스칼라
 *   - TABLES  ET_RETURN / RETURN (BAPIRET2)
 *   위 중 하나라도 TYPE 이 E/A 면 실패. W 는 성공으로 보되 메시지를 RfcResult 에 남긴다.
 *
 * 모든 호출은 RfcLogDao 로 CM_RFC_LOG 에 남긴다 (DB 는 로그·화면 설정 용도로만 쓴다).
 */
public abstract class BaseRfcDao {

    protected final Logger log = Logger.getLogger(getClass());

    private static final ThreadLocal unitClient = new ThreadLocal();

    private RfcLogDao rfcLog = new RfcLogDao();

    // ------------------------------------------------------------------ 실행

    protected RfcResult call(String fnName, RfcParam p) throws RfcException {
        JCO.Client client = (JCO.Client) unitClient.get();
        boolean pooled = client == null;
        if (pooled) client = SapConnectionPool.getClient();
        try {
            return execute(client, fnName, p);
        } finally {
            if (pooled) SapConnectionPool.release(client);
        }
    }

    protected RfcResult callAndCommit(String fnName, RfcParam p) throws RfcException {
        JCO.Client client = (JCO.Client) unitClient.get();
        boolean pooled = client == null;
        if (pooled) client = SapConnectionPool.getClient();
        try {
            RfcResult r;
            try {
                r = execute(client, fnName, p);
            } catch (RfcException e) {
                rollback(client);
                throw e;
            }
            if (pooled) commit(client);
            return r;
        } finally {
            if (pooled) SapConnectionPool.release(client);
        }
    }

    public static void beginUnit() {
        if (unitClient.get() != null) throw new IllegalStateException("RFC unit 이 이미 열려 있음");
        unitClient.set(SapConnectionPool.getClient());
    }

    public static void commitUnit() throws RfcException {
        JCO.Client c = (JCO.Client) unitClient.get();
        if (c != null) commit(c);
    }

    public static void rollbackUnit() {
        JCO.Client c = (JCO.Client) unitClient.get();
        if (c != null) rollback(c);
    }

    /** finally 에서 반드시 호출 */
    public static void endUnit() {
        JCO.Client c = (JCO.Client) unitClient.get();
        unitClient.set(null);
        SapConnectionPool.release(c);
    }

    private static void commit(JCO.Client client) throws RfcException {
        JCO.Function f = SapConnectionPool.createFunction("BAPI_TRANSACTION_COMMIT");
        f.getImportParameterList().setValue("X", "WAIT");
        client.execute(f);
        JCO.Structure ret = f.getExportParameterList().getStructure("RETURN");
        if ("E".equals(ret.getString("TYPE")) || "A".equals(ret.getString("TYPE"))) {
            throw new RfcException("CM.E903", ret.getString("MESSAGE"), ret.getString("ID"), ret.getString("NUMBER"));
        }
    }

    private static void rollback(JCO.Client client) {
        try {
            JCO.Function f = SapConnectionPool.createFunction("BAPI_TRANSACTION_ROLLBACK");
            client.execute(f);
        } catch (Exception ignore) {
        }
    }

    private RfcResult execute(JCO.Client client, String fnName, RfcParam p) throws RfcException {
        long start = System.currentTimeMillis();
        JCO.Function fn = SapConnectionPool.createFunction(fnName);
        RfcResult r = new RfcResult();
        String err = null;
        try {
            bindImports(fn, p);
            bindTables(fn, p);
            client.execute(fn);
            readExports(fn, r);
            readOutStructures(fn, p, r);
            readOutTables(fn, p, r);
            readReturn(fn, r);
            if (r.isError()) {
                err = r.getReturnMessage();
                throw new RfcException("CM.E902", r.getReturnMessage());
            }
            return r;
        } catch (JCO.AbapException e) {
            // RAISING 예외 (NOT_FOUND, NO_AUTH ...) — 예외 키를 메시지 코드로 그대로 매핑
            err = e.getKey();
            throw new RfcException("SAP." + e.getKey(), e.getMessage());
        } catch (JCO.Exception e) {
            err = e.getMessage();
            throw new RfcException("CM.E900", e.getMessage());
        } finally {
            rfcLog.write(fnName, p.toString(), err, System.currentTimeMillis() - start);
        }
    }

    // ------------------------------------------------------------------ 바인딩

    private void bindImports(JCO.Function fn, RfcParam p) {
        JCO.ParameterList imp = fn.getImportParameterList();
        for (Iterator it = p.getImports().entrySet().iterator(); it.hasNext();) {
            Map.Entry e = (Map.Entry) it.next();
            imp.setValue(e.getValue(), (String) e.getKey());
        }
        for (Iterator it = p.getStructures().entrySet().iterator(); it.hasNext();) {
            Map.Entry e = (Map.Entry) it.next();
            JCO.Structure s = imp.getStructure((String) e.getKey());
            for (Iterator f = ((Map) e.getValue()).entrySet().iterator(); f.hasNext();) {
                Map.Entry fe = (Map.Entry) f.next();
                s.setValue(fe.getValue(), (String) fe.getKey());
            }
        }
    }

    private void bindTables(JCO.Function fn, RfcParam p) {
        JCO.ParameterList tbl = fn.getTableParameterList();
        for (Iterator it = p.getTables().entrySet().iterator(); it.hasNext();) {
            Map.Entry e = (Map.Entry) it.next();
            JCO.Table t = tbl.getTable((String) e.getKey());
            for (Iterator r = ((List) e.getValue()).iterator(); r.hasNext();) {
                Map row = (Map) r.next();
                t.appendRow();
                for (Iterator f = row.entrySet().iterator(); f.hasNext();) {
                    Map.Entry fe = (Map.Entry) f.next();
                    t.setValue(fe.getValue(), (String) fe.getKey());
                }
            }
        }
    }

    private void readExports(JCO.Function fn, RfcResult r) {
        JCO.ParameterList exp = fn.getExportParameterList();
        if (exp == null) return;
        for (int i = 0; i < exp.getFieldCount(); i++) {
            JCO.Field f = exp.getField(i);
            if (!f.isStructure() && !f.isTable()) r.getExports().put(f.getName(), f.getString());
        }
    }

    private void readOutStructures(JCO.Function fn, RfcParam p, RfcResult r) {
        for (Iterator it = p.getOutStructures().iterator(); it.hasNext();) {
            String name = (String) it.next();
            r.putStructure(name, toDataMap(fn.getExportParameterList().getStructure(name)));
        }
    }

    private void readOutTables(JCO.Function fn, RfcParam p, RfcResult r) {
        for (Iterator it = p.getOutTables().iterator(); it.hasNext();) {
            String name = (String) it.next();
            r.putTable(name, toList(fn.getTableParameterList().getTable(name)));
        }
    }

    private void readReturn(JCO.Function fn, RfcResult r) {
        JCO.ParameterList exp = fn.getExportParameterList();
        JCO.ParameterList tbl = fn.getTableParameterList();

        if (exp != null && exp.hasField("E_RETURN")) {
            JCO.Structure s = exp.getStructure("E_RETURN");
            mergeReturn(r, s.getString("TYPE"), s.getString("MESSAGE"));
        }
        if (exp != null && exp.hasField("RETURN") && exp.getField("RETURN").isStructure()) {
            JCO.Structure s = exp.getStructure("RETURN");
            mergeReturn(r, s.getString("TYPE"), s.getString("MESSAGE"));
        }
        if (exp != null && exp.hasField("E_TYPE")) {
            mergeReturn(r, exp.getString("E_TYPE"), exp.getString("E_MESSAGE"));
        }
        String[] retTables = { "ET_RETURN", "RETURN" };
        for (int i = 0; i < retTables.length; i++) {
            if (tbl == null || !tbl.hasField(retTables[i])) continue;
            JCO.Table t = tbl.getTable(retTables[i]);
            for (int k = 0; k < t.getNumRows(); k++) {
                t.setRow(k);
                mergeReturn(r, t.getString("TYPE"), t.getString("MESSAGE"));
            }
        }
    }

    private static final String SEVERITY = " SIWEA";

    private void mergeReturn(RfcResult r, String type, String msg) {
        if (type == null || type.trim().length() == 0) return;
        r.getReturnMessages().add(type + ":" + msg);
        if (SEVERITY.indexOf(type) > SEVERITY.indexOf(r.getReturnType())) {
            r.setReturnType(type);
            r.setReturnMessage(msg);
        }
    }

    // ------------------------------------------------------------------ 변환

    protected DataMap toDataMap(JCO.Record rec) {
        DataMap m = new DataMap();
        for (int i = 0; i < rec.getFieldCount(); i++) {
            JCO.Field f = rec.getField(i);
            m.put(f.getName(), f.getString().trim());
        }
        return m;
    }

    protected List toList(JCO.Table t) {
        List list = new ArrayList();
        for (int i = 0; i < t.getNumRows(); i++) {
            t.setRow(i);
            list.add(toDataMap(t));
        }
        return list;
    }

    /**
     * Z RFC 대부분이 페이징을 못 해서 전체를 받아 메모리에서 자른다.
     * (I_MAXROWS 로 상한만 걸고, 넘치면 화면에 "조건을 좁혀 주세요" 경고)
     */
    protected PageList toPageList(List all, DataMap param) {
        int pageNo = Math.max(1, param.getInt("pageNo"));
        int pageSize = param.getInt("pageSize") > 0 ? param.getInt("pageSize") : 15;
        int from = Math.min((pageNo - 1) * pageSize, all.size());
        int to = Math.min(from + pageSize, all.size());
        return new PageList(new ArrayList(all.subList(from, to)), all.size(), pageNo, pageSize);
    }
}
