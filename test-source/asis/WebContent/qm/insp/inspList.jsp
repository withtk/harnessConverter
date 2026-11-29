<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ include file="/common/include/header.jsp" %>
<%@ page import="java.util.*, com.erp.fw.data.DataMap, com.erp.fw.rfc.RfcUtil" %>
<%
    // /qm/inspList.do — Z_QM_INSPLOT_LIST.ET_LIST (페이징 없음, 전체 표시)
    DataMap param = (DataMap) request.getAttribute("param");
    List lotList = (List) request.getAttribute("lotList");
%>
<html>
<head><title>검사 관리</title></head>
<body>
<h2>검사 관리</h2>
<form name="frm" method="post">
  <input type="hidden" name="_menuId" value="QM0101"/>
  검사유형 <select name="art">
    <option value="01" <%="01".equals(param.getString("art")) ? "selected" : ""%>>입고검사</option>
    <option value="03" <%="03".equals(param.getString("art")) ? "selected" : ""%>>공정검사</option>
    <option value="04" <%="04".equals(param.getString("art")) ? "selected" : ""%>>최종검사</option>
  </select>
  생성일 <input type="text" name="fromDt" value="<%=param.getString("fromDt")%>" size="10" class="date"/> ~
         <input type="text" name="toDt" value="<%=param.getString("toDt")%>" size="10" class="date"/>
  자재 <input type="text" name="matnr" value="<%=param.getString("matnr")%>" size="10"/>
  업체 <input type="text" name="lifnr" value="<%=param.getString("lifnr")%>" size="10"/>
  <label><input type="checkbox" name="openOnlyYn" value="Y" <%="Y".equals(param.getString("openOnlyYn")) ? "checked" : ""%>/> 미판정만</label>
  <button type="button" onclick="gfnSubmit(document.frm, '/qm/inspList.do')">조회</button>
</form>

<div>총 <%=lotList.size()%>건</div>
<table class="grid">
  <tr><th>검사로트</th><th>자재</th><th>자재명</th><th>배치</th><th>수량</th><th>생성일</th><th>업체</th><th>판정</th><th></th></tr>
<% for (int i = 0; i < lotList.size(); i++) {
       DataMap l = (DataMap) lotList.get(i);
       String lot = RfcUtil.alphaOut(l.getString("PRUEFLOS"));
       String vcode = l.getString("VCODE"); %>
  <tr>
    <td><%=lot%></td><td><%=RfcUtil.alphaOut(l.getString("MATNR"))%></td><td class="left"><%=l.getString("MAKTX")%></td>
    <td><%=l.getString("CHARG")%></td><td class="num"><%=l.getString("LOSMENGE")%> <%=l.getString("MENGENEINH")%></td>
    <td><%=RfcUtil.toUiDate(l.getString("ENSTEHDAT"))%></td><td class="left"><%=l.getString("NAME1")%></td>
    <td class="<%="R".equals(vcode) ? "red" : ""%>"><%="A".equals(vcode) ? "합격" : "R".equals(vcode) ? "불합격" : "S".equals(vcode) ? "특채" : "-"%></td>
    <td><button type="button" onclick="location.href=CTX+'/qm/inspResultForm.do?_menuId=QM0101&prueflos=<%=lot%>'"><%=vcode.length() == 0 ? "결과입력" : "보기"%></button></td>
  </tr>
<% } %>
</table>
</body>
</html>
