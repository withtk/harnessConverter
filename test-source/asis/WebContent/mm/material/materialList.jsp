<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ include file="/common/include/header.jsp" %>
<%@ page import="java.util.*, com.erp.fw.data.DataMap, com.erp.fw.dao.PageList, com.erp.fw.rfc.RfcUtil" %>
<%
    // /mm/materialList.do (MaterialCommand.materialList) — Z_MM_MATERIAL_LIST 결과 (SAP 필드명 그대로)
    DataMap param = (DataMap) request.getAttribute("param");
    PageList list = (PageList) request.getAttribute("matList");
%>
<html>
<head><title>자재 조회</title></head>
<body>
<h2>자재 조회</h2>
<form name="frm" method="post">
  <input type="hidden" name="_menuId" value="MM0101"/>
  <input type="hidden" name="searchYn" value="Y"/>
  <input type="hidden" name="pageNo" value="<%=param.getString("pageNo")%>"/>
  <table class="search">
    <tr>
      <th>자재코드</th>
      <td><input type="text" name="matnrFr" value="<%=param.getString("matnrFr")%>" size="12"/> ~
          <input type="text" name="matnrTo" value="<%=param.getString("matnrTo")%>" size="12"/></td>
      <th>자재명</th>
      <td><input type="text" name="maktx" value="<%=param.getString("maktx")%>"/></td>
    </tr>
    <tr>
      <th>자재유형</th>
      <td><erp:sapCodeSelect domain="MTART" name="mtart" selected="<%=param.getString(\"mtart\")%>" all="Y"/></td>
      <th>자재그룹</th>
      <td><erp:sapCodeSelect domain="MATKL" name="matkl" selected="<%=param.getString(\"matkl\")%>" all="Y"/>
          <label><input type="checkbox" name="inclDelYn" value="Y" <%="Y".equals(param.getString("inclDelYn")) ? "checked" : ""%>/> 삭제표시 포함</label></td>
      <td><button type="button" onclick="fnSearch()">조회</button></td>
    </tr>
  </table>
</form>

<% if (list != null) { %>
<% if ("Y".equals(param.getString("_overMax"))) { %>
<div class="warn">조회 결과가 3,000건을 넘어 일부만 표시합니다. 조건을 좁혀 주세요.</div>
<% } %>
<div>총 <%=list.getTotalCount()%>건</div>
<table class="grid">
  <tr><th>자재코드</th><th>자재명</th><th>규격</th><th>제조사</th><th>유형</th><th>그룹</th><th>단위</th><th>상태</th></tr>
<% for (int i = 0; i < list.size(); i++) {
       DataMap row = (DataMap) list.get(i);
       String matnr = RfcUtil.alphaOut(row.getString("MATNR"));
       boolean deleted = "X".equals(row.getString("LVORM")); %>
  <tr class="<%=deleted ? "gray" : ""%>" ondblclick="fnDetail('<%=matnr%>')">
    <td><a href="#" onclick="fnDetail('<%=matnr%>')"><%=matnr%></a></td>
    <td><%=row.getString("MAKTX")%></td>
    <td><%=row.getString("ZZSPEC")%></td>
    <td><%=row.getString("ZZMAKER")%></td>
    <td><%=row.getString("MTART")%></td>
    <td><%=row.getString("MATKL")%></td>
    <td><%=row.getString("MEINS")%></td>
    <td><%=deleted ? "삭제" : "사용"%></td>
  </tr>
<% } %>
<% if (list.size() == 0) { %><tr><td colspan="8" class="nodata">조회된 데이터가 없습니다.</td></tr><% } %>
</table>
<erp:paging pageList="<%=list%>" func="fnGoPage"/>
<% } %>

<script type="text/javascript">
function fnSearch() {
    if (document.frm.matnrFr.value == '' && document.frm.maktx.value == '' && document.frm.mtart.value == '') {
        alert('자재코드, 자재명, 자재유형 중 하나는 입력하세요.');
        return;
    }
    document.frm.pageNo.value = '1';
    gfnSubmit(document.frm, '/mm/materialList.do');
}
function fnGoPage(n) {
    document.frm.pageNo.value = n;
    gfnSubmit(document.frm, '/mm/materialList.do');
}
function fnDetail(matnr) {
    gfnPopup('/mm/materialDetail.do?_menuId=MM0101&matnr=' + matnr, 'matDetail', 900, 650);
}
</script>
</body>
</html>
