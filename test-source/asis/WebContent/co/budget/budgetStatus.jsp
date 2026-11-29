<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ include file="/common/include/header.jsp" %>
<%@ page import="java.util.*, com.erp.fw.data.DataMap, com.erp.fw.rfc.*, com.sap.mw.jco.JCO" %>
<%
    /*
     * 원가센터 예산 현황 (메뉴 CO0101) — Command 없이 JSP 에서 바로 RFC 호출 (2011 긴급 요청 화면)
     * URL: /co/budget/budgetStatus.jsp 직접 호출. command-*.xml 에 없음.
     * RFC: Z_CO_BUDGET_STATUS  (I_KOKRS, I_GJAHR, I_KOSTL_FR/TO, I_PERBL_TO)
     *      → ET_BUDGET(KOSTL, KTEXT, KSTAR 원가요소, KSTAR_TX, PLAN_AMT, ACT_AMT, COMMIT_AMT, AVAIL_AMT)
     */
    request.setCharacterEncoding("UTF-8");
    String gjahr = request.getParameter("gjahr");
    if (gjahr == null || gjahr.length() == 0) gjahr = new java.text.SimpleDateFormat("yyyy").format(new Date());
    String perbl = request.getParameter("perbl");
    if (perbl == null || perbl.length() == 0) perbl = new java.text.SimpleDateFormat("MM").format(new Date());
    String kostlFr = request.getParameter("kostlFr") == null ? loginUser.getDeptCostCenter() : request.getParameter("kostlFr");
    String kostlTo = request.getParameter("kostlTo") == null ? kostlFr : request.getParameter("kostlTo");

    List rows = new ArrayList();
    String errMsg = null;
    JCO.Client client = SapConnectionPool.getClient();
    try {
        JCO.Function fn = SapConnectionPool.createFunction("Z_CO_BUDGET_STATUS");
        JCO.ParameterList ip = fn.getImportParameterList();
        ip.setValue("1000", "I_KOKRS");
        ip.setValue(gjahr, "I_GJAHR");
        ip.setValue(RfcUtil.alphaIn(kostlFr, 10), "I_KOSTL_FR");
        ip.setValue(RfcUtil.alphaIn(kostlTo, 10), "I_KOSTL_TO");
        ip.setValue("0" + perbl, "I_PERBL_TO");   // 기간은 3자리 (001~012)
        client.execute(fn);
        JCO.Table t = fn.getTableParameterList().getTable("ET_BUDGET");
        for (int i = 0; i < t.getNumRows(); i++) {
            t.setRow(i);
            DataMap m = new DataMap();
            m.put("KOSTL", RfcUtil.alphaOut(t.getString("KOSTL")));
            m.put("KTEXT", t.getString("KTEXT"));
            m.put("KSTAR", RfcUtil.alphaOut(t.getString("KSTAR")));
            m.put("KSTAR_TX", t.getString("KSTAR_TX"));
            m.put("PLAN_AMT", new Long(Math.round(t.getDouble("PLAN_AMT") * 100)));
            m.put("ACT_AMT", new Long(Math.round(t.getDouble("ACT_AMT") * 100)));
            m.put("COMMIT_AMT", new Long(Math.round(t.getDouble("COMMIT_AMT") * 100)));
            m.put("AVAIL_AMT", new Long(Math.round(t.getDouble("AVAIL_AMT") * 100)));
            rows.add(m);
        }
    } catch (Exception e) {
        errMsg = e.getMessage();
    } finally {
        JCO.releaseClient(client);
    }
    java.text.DecimalFormat df = new java.text.DecimalFormat("#,##0");
%>
<html>
<head><title>예산 현황</title></head>
<body>
<h2>원가센터 예산 현황</h2>
<form name="frm" method="get" action="<%=ctx%>/co/budget/budgetStatus.jsp">
  연도 <input type="text" name="gjahr" value="<%=gjahr%>" size="4"/>
  ~월 <input type="text" name="perbl" value="<%=perbl%>" size="2"/>
  원가센터 <input type="text" name="kostlFr" value="<%=kostlFr%>" size="10"/> ~ <input type="text" name="kostlTo" value="<%=kostlTo%>" size="10"/>
  <button type="submit">조회</button>
</form>
<% if (errMsg != null) { %><div class="red">SAP 조회 오류: <%=errMsg%></div><% } %>
<table class="grid">
  <tr><th>원가센터</th><th>명칭</th><th>원가요소</th><th>요소명</th><th>예산</th><th>실적</th><th>약정</th><th>잔액</th><th>집행률</th></tr>
<% long sp = 0, sa = 0, sc = 0, sv = 0; String prevK = "";
   for (int i = 0; i < rows.size(); i++) {
       DataMap r = (DataMap) rows.get(i);
       long plan = ((Long) r.get("PLAN_AMT")).longValue(), act = ((Long) r.get("ACT_AMT")).longValue();
       long cmt = ((Long) r.get("COMMIT_AMT")).longValue(), avail = ((Long) r.get("AVAIL_AMT")).longValue();
       sp += plan; sa += act; sc += cmt; sv += avail;
       int rate = plan == 0 ? 0 : (int) ((act + cmt) * 100 / plan);
       boolean newK = !r.getString("KOSTL").equals(prevK); prevK = r.getString("KOSTL"); %>
  <tr>
    <td><%=newK ? r.getString("KOSTL") : ""%></td><td class="left"><%=newK ? r.getString("KTEXT") : ""%></td>
    <td><%=r.getString("KSTAR")%></td><td class="left"><%=r.getString("KSTAR_TX")%></td>
    <td class="num"><%=df.format(plan)%></td><td class="num"><%=df.format(act)%></td>
    <td class="num"><%=df.format(cmt)%></td><td class="num <%=avail < 0 ? "red" : ""%>"><%=df.format(avail)%></td>
    <td class="num <%=rate >= 100 ? "red" : ""%>"><%=rate%>%</td>
  </tr>
<% } %>
  <tr class="sum"><td colspan="4">합계</td><td class="num"><%=df.format(sp)%></td><td class="num"><%=df.format(sa)%></td>
      <td class="num"><%=df.format(sc)%></td><td class="num"><%=df.format(sv)%></td><td></td></tr>
</table>
</body>
</html>
