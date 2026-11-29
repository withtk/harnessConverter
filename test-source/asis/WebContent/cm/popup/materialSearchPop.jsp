<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ include file="/common/include/header.jsp" %>
<%@ page import="java.util.*, com.erp.fw.data.DataMap, com.erp.fw.rfc.RfcUtil" %>
<%
    // /cm/materialSearchPop.do (CommonPopupCommand.materialSearchPop)
    // 결과 키는 SAP 필드명: MATNR 자재, MAKTX 자재명, MTART 자재유형, MEINS 단위, LABST 가용재고
    DataMap param = (DataMap) request.getAttribute("param");
    List matList = (List) request.getAttribute("matList");
    List favList = (List) request.getAttribute("favList");
    String callback = param.getString("callback").length() == 0 ? "fnSetMaterial" : param.getString("callback");
    String rowIdx = param.getString("rowIdx");
%>
<html>
<head><title>자재 검색</title></head>
<body class="popup">
<h3>자재 검색</h3>
<form name="frm" method="post">
  <input type="hidden" name="searchYn" value="Y"/>
  <input type="hidden" name="callback" value="<%=callback%>"/>
  <input type="hidden" name="rowIdx" value="<%=rowIdx%>"/>
  자재코드 <input type="text" name="matnr" value="<%=param.getString("matnr")%>" size="12"/>
  자재명 <input type="text" name="maktx" value="<%=param.getString("maktx")%>"/>
  유형 <erp:sapCodeSelect domain="MTART" name="mtart" selected="<%=param.getString(\"mtart\")%>" all="Y"/>
  <button type="button" onclick="gfnSubmit(document.frm, '/cm/materialSearchPop.do')">조회</button>
</form>

<% if (matList == null && favList != null && favList.size() > 0) { %>
<h4>자주 쓰는 자재</h4>
<ul>
<% for (int i = 0; i < favList.size(); i++) { DataMap f = (DataMap) favList.get(i); %>
  <li><a href="#" onclick="fnPick('<%=RfcUtil.alphaOut(f.getString("MATNR"))%>', '<%=f.getString("MAKTX")%>', '', '')"><%=f.getString("MAKTX")%></a></li>
<% } %>
</ul>
<% } %>

<% if (matList != null) { %>
<% if (matList.size() >= 200) { %><div class="warn">200건 이상입니다. 조건을 좁혀 주세요.</div><% } %>
<table class="grid">
  <tr><th>자재코드</th><th>자재명</th><th>유형</th><th>단위</th><th>가용재고</th></tr>
<% for (int i = 0; i < matList.size(); i++) {
       DataMap m = (DataMap) matList.get(i);
       String matnr = RfcUtil.alphaOut(m.getString("MATNR")); %>
  <tr onclick="fnPick('<%=matnr%>', '<%=m.getString("MAKTX").replaceAll("'", "\\\\'")%>', '<%=m.getString("MEINS")%>', '<%=m.getString("LABST")%>')" style="cursor:pointer">
    <td><%=matnr%></td>
    <td><%=m.getString("MAKTX")%></td>
    <td><%=m.getString("MTART")%></td>
    <td><%=m.getString("MEINS")%></td>
    <td class="num"><%=RfcUtil.normalizeSign(m.getString("LABST"))%></td>
  </tr>
<% } %>
</table>
<% } %>

<script type="text/javascript">
function fnPick(matnr, maktx, meins, labst) {
    var rowIdx = '<%=rowIdx%>';
    if (rowIdx.length > 0) opener.<%=callback%>(rowIdx, matnr, maktx, meins, labst);
    else opener.<%=callback%>(matnr, maktx, meins, labst);
    self.close();
}
</script>
</body>
</html>
