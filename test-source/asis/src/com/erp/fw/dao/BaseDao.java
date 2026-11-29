package com.erp.fw.dao;

import java.sql.SQLException;
import java.util.List;

import com.erp.fw.data.DataMap;
import com.ibatis.sqlmap.client.SqlMapClient;

/**
 * iBatis 2 SqlMapClient 래퍼. statement id 는 "네임스페이스.id" (sql-map-config 의 useStatementNamespaces=true).
 * 트랜잭션은 호출하는 쪽(Service 또는 Command)이 getSqlMapClient().startTransaction() 으로 직접 묶는다.
 */
public abstract class BaseDao {

    public SqlMapClient getSqlMapClient() {
        return SqlMapHolder.getClient();
    }

    protected List queryForList(String id, Object param) throws SQLException {
        return getSqlMapClient().queryForList(id, param);
    }

    protected Object queryForObject(String id, Object param) throws SQLException {
        return getSqlMapClient().queryForObject(id, param);
    }

    protected Object insert(String id, Object param) throws SQLException {
        return getSqlMapClient().insert(id, param);
    }

    protected int update(String id, Object param) throws SQLException {
        return getSqlMapClient().update(id, param);
    }

    /**
     * 페이징 조회. param 의 pageNo(기본 1)·pageSize(기본 15) 로 _startRow/_endRow 를 계산해 넣고
     * id 로 목록을, id + "Count" 로 총건수를 조회한다. 그래서 목록 SQL 마다 xxxCount 짝이 있어야 한다.
     */
    protected PageList queryForPage(String id, DataMap param) throws SQLException {
        int pageNo = Math.max(1, param.getInt("pageNo"));
        int pageSize = param.getInt("pageSize") > 0 ? param.getInt("pageSize") : 15;
        param.put("_startRow", new Integer((pageNo - 1) * pageSize + 1));
        param.put("_endRow", new Integer(pageNo * pageSize));
        Integer total = (Integer) queryForObject(id + "Count", param);
        List rows = queryForList(id, param);
        return new PageList(rows, total.intValue(), pageNo, pageSize);
    }
}
