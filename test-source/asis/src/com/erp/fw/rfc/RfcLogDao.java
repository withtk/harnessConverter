package com.erp.fw.rfc;

import org.apache.log4j.Logger;

import com.erp.fw.dao.BaseDao;
import com.erp.fw.data.DataMap;

/** RFC 호출 이력 → CM_RFC_LOG (sqlmap cm/RfcLog.xml). 로그 실패는 업무를 막지 않는다 */
public class RfcLogDao extends BaseDao {

    private static final Logger log = Logger.getLogger(RfcLogDao.class);

    public void write(String fnName, String params, String error, long elapsed) {
        try {
            DataMap m = new DataMap();
            m.put("fnName", fnName);
            m.put("params", params.length() > 2000 ? params.substring(0, 2000) : params);
            m.put("successYn", error == null ? "Y" : "N");
            m.put("errorMsg", error);
            m.put("elapsedMs", new Long(elapsed));
            insert("cm.rfclog.insertRfcLog", m);
        } catch (Exception e) {
            log.warn("RFC 로그 실패: " + fnName, e);
        }
    }
}
