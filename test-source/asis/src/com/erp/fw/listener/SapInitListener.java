package com.erp.fw.listener;

import java.io.InputStream;

import javax.servlet.ServletContextEvent;
import javax.servlet.ServletContextListener;

import com.erp.fw.rfc.SapConnectionPool;

/** web.xml 에 SqlMapInitListener 다음으로 등록. SAP 접속 실패해도 WAS 는 뜨게 (RFC 화면만 오류) */
public class SapInitListener implements ServletContextListener {

    public void contextInitialized(ServletContextEvent e) {
        InputStream in = null;
        try {
            in = e.getServletContext().getResourceAsStream("/WEB-INF/config/sap.properties");
            SapConnectionPool.init(in);
        } catch (Exception ex) {
            e.getServletContext().log("SAP pool 초기화 실패", ex);
        } finally {
            try { if (in != null) in.close(); } catch (Exception ignore) {}
        }
    }

    public void contextDestroyed(ServletContextEvent e) {
        SapConnectionPool.shutdown();
    }
}
