package com.erp.fw.rfc;

import java.io.InputStream;
import java.util.Properties;

import org.apache.log4j.Logger;

import com.sap.mw.jco.IRepository;
import com.sap.mw.jco.JCO;

/**
 * SAP JCo 2.x 클라이언트 풀. 기동 시 SapInitListener 가 init() 을 한 번 부른다.
 * 접속 정보: /WEB-INF/config/sap.properties (운영/개발은 빌드 시 파일을 바꿔 끼움)
 *
 * ※ 풀 이름은 "ERP_POOL" 고정. 함수 템플릿은 Repository 가 캐시하므로
 *   SAP 쪽 RFC 인터페이스가 바뀌면 WAS 재기동해야 반영된다.
 */
public class SapConnectionPool {

    private static final Logger log = Logger.getLogger(SapConnectionPool.class);

    public static final String POOL_NAME = "ERP_POOL";

    private static IRepository repository;
    private static boolean initialized = false;

    public static synchronized void init(InputStream propStream) throws Exception {
        if (initialized) return;
        Properties p = new Properties();
        p.load(propStream);

        int maxConn = Integer.parseInt(p.getProperty("sap.pool.max", "10"));
        JCO.addClientPool(POOL_NAME, maxConn,
                p.getProperty("sap.client"),
                p.getProperty("sap.user"),
                p.getProperty("sap.passwd"),
                p.getProperty("sap.lang", "KO"),
                p.getProperty("sap.ashost"),
                p.getProperty("sap.sysnr"));

        repository = JCO.createRepository("ERP_REPO", POOL_NAME);
        initialized = true;
        log.info("SAP pool 생성: " + p.getProperty("sap.ashost") + "/" + p.getProperty("sap.client") + " max=" + maxConn);
    }

    public static JCO.Client getClient() {
        return JCO.getClient(POOL_NAME);
    }

    public static void release(JCO.Client client) {
        if (client != null) JCO.releaseClient(client);
    }

    /** 함수 템플릿 조회. 없는 함수명이면 RfcException("CM.E901") */
    public static JCO.Function createFunction(String name) throws RfcException {
        try {
            com.sap.mw.jco.IFunctionTemplate ft = repository.getFunctionTemplate(name.toUpperCase());
            if (ft == null) throw new RfcException("CM.E901", name + " 함수 템플릿 없음");
            return ft.getFunction();
        } catch (RfcException e) {
            throw e;
        } catch (Exception e) {
            throw new RfcException("CM.E901", name + " : " + e.getMessage());
        }
    }

    public static void shutdown() {
        JCO.removeClientPool(POOL_NAME);
        initialized = false;
    }
}
