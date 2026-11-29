<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ include file="/common/include/header.jsp" %>
<%@ page import="java.util.*, com.erp.fw.data.DataMap, com.erp.fw.rfc.RfcUtil" %>
<%
    DataMap param = (DataMap) request.getAttribute("param");
    List vendorList = (List) request.getAttribute("vendorList");
%>
<html>
<head><title>구매처 검색</title></head>
<body class="popup">
<h3>구매처 검색</h3>
<form name="frm" method="post">
  <input type="hidden" name="searchYn" value="Y"/>
  구매조직 <select name="ekorg"><option value="1000">국내구매</option><option value="2000" <%="2000".equals(param.getString("ekorg")) ? "selected" : ""%>>해외구매</option></select>
  업체코드 <input type="text" name="lifnr" value="<%=param.getString("lifnr")%>" size="10"/>
  업체명 <input type="text" name="name1" value="<%=param.getString("name1")%>"/>
  사업자번호 <input type="text" name="bizNo" value="<%=param.getString("bizNo")%>" size="12"/>
  <button type="button" onclick="gfnSubmit(document.frm, '/cm/vendorSearchPop.do')">조회</button>
</form>
<% if (vendorList != null) { %>
<table class="grid">
  <tr><th>업체코드</th><th>업체명</th><th>사업자번호</th><th>지역</th><th>전화</th></tr>
<% for (int i = 0; i < vendorList.size(); i++) { DataMap v = (DataMap) vendorList.get(i);
       String lifnr = RfcUtil.alphaOut(v.getString("LIFNR"));
       String stcd2 = v.getString("STCD2");
       if (stcd2.length() == 10) stcd2 = stcd2.substring(0,3) + "-" + stcd2.substring(3,5) + "-" + stcd2.substring(5); %>
  <tr onclick="opener.fnSetVendor('<%=lifnr%>', '<%=v.getString("NAME1")%>'); self.close();" style="cursor:pointer">
    <td><%=lifnr%></td><td><%=v.getString("NAME1")%></td><td><%=stcd2%></td><td><%=v.getString("ORT01")%></td><td><%=v.getString("TELF1")%></td>
  </tr>
<% } %>
<% if (vendorList.size() == 0) { %><tr><td colspan="5" class="nodata">조회된 데이터가 없습니다.</td></tr><% } %>
</table>
<% } %>
</body>
</html>
