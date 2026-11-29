<%@ page contentType="application/vnd.ms-excel; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ page import="java.util.*, com.erp.fw.data.DataMap, com.erp.fw.dao.PageList, com.erp.fw.rfc.RfcUtil" %>
<%
    // /sd/soListExcel.do — soList 와 같은 Command(Z_SD_SO_LIST), HTML 표를 xls 로 내려보냄
    // ※ PageList 라 현재 페이지만 나간다 (pageSize=99999 로 넘겨서 우회)
    response.setHeader("Content-Disposition", "attachment; filename=soList_" + System.currentTimeMillis() + ".xls");
    PageList list = (PageList) request.getAttribute("soList");
%>
<table border="1">
  <tr><th>수주번호</th><th>유형</th><th>생성일</th><th>판매처코드</th><th>판매처</th><th>고객PO</th><th>납기요청</th><th>금액</th><th>통화</th><th>상태</th></tr>
<% for (int i = 0; i < list.size(); i++) { DataMap r = (DataMap) list.get(i); %>
  <tr>
    <td style="mso-number-format:'\@'"><%=RfcUtil.alphaOut(r.getString("VBELN"))%></td>
    <td><%=r.getString("AUART")%></td>
    <td><%=RfcUtil.toUiDate(r.getString("ERDAT"))%></td>
    <td style="mso-number-format:'\@'"><%=RfcUtil.alphaOut(r.getString("KUNNR"))%></td>
    <td><%=r.getString("NAME1")%></td>
    <td><%=r.getString("BSTKD")%></td>
    <td><%=RfcUtil.toUiDate(r.getString("VDATU"))%></td>
    <td><%=RfcUtil.toUiAmount(r.getString("NETWR"), r.getString("WAERS"))%></td>
    <td><%=r.getString("WAERS")%></td>
    <td><%=r.getString("GBSTK")%></td>
  </tr>
<% } %>
</table>
