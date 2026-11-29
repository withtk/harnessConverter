package com.erp.fw.servlet;

import java.io.IOException;
import java.lang.reflect.Method;

import javax.servlet.ServletConfig;
import javax.servlet.ServletException;
import javax.servlet.http.HttpServlet;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;

import com.erp.fw.command.AbstractCommand;
import com.erp.fw.command.CommandConfig;
import com.erp.fw.command.CommandMapping;
import com.erp.fw.context.ErpContext;

/**
 * *.do 요청 진입점.
 * URI 로 command-*.xml 의 &lt;action&gt; 을 찾아 Command 의 method 를 리플렉션으로 호출한 뒤
 * forward(JSP) 하거나, type="ajax" 이면 ctx 결과를 JSON 으로 쓴다.
 */
public class ErpFrontServlet extends HttpServlet {

    private CommandConfig config;

    public void init(ServletConfig sc) throws ServletException {
        super.init(sc);
        config = CommandConfig.load(sc.getServletContext(), sc.getInitParameter("commandConfig"));
    }

    protected void service(HttpServletRequest req, HttpServletResponse res) throws ServletException, IOException {
        String uri = req.getRequestURI().substring(req.getContextPath().length());
        CommandMapping m = config.find(uri);
        if (m == null) {
            res.sendError(HttpServletResponse.SC_NOT_FOUND);
            return;
        }

        ErpContext ctx = new ErpContext(req, res, m);
        try {
            AbstractCommand cmd = (AbstractCommand) Class.forName(m.getClassName()).newInstance();
            Method method = cmd.getClass().getMethod(m.getMethod(), new Class[] { ErpContext.class });
            cmd.before(ctx);
            method.invoke(cmd, new Object[] { ctx });
        } catch (Exception e) {
            Throwable cause = e.getCause() != null ? e.getCause() : e;
            if (ctx.isAjax()) {
                ctx.writeError(cause);
                return;
            }
            req.setAttribute("_error", cause);
            req.getRequestDispatcher("/common/error.jsp").forward(req, res);
            return;
        }

        if (ctx.isAjax()) {
            ctx.writeJson();
            return;
        }
        String fwd = ctx.getForward() != null ? ctx.getForward() : m.getForward();
        if (fwd.startsWith("redirect:")) {
            res.sendRedirect(req.getContextPath() + fwd.substring("redirect:".length()));
        } else {
            req.setAttribute("param", ctx.getParam());
            req.getRequestDispatcher(fwd).forward(req, res);
        }
    }
}
