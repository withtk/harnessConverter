<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ include file="/common/include/header.jsp" %>
<%@ page import="java.util.*, com.erp.fw.data.DataMap, com.erp.fw.rfc.RfcUtil" %>
<%
    // /mm/materialDetail.do — Z_MM_MATERIAL_DETAIL (ES_BASIC, ES_PLANT, ET_UNIT, ET_STOCK)
    DataMap basic = (DataMap) request.getAttribute("basic");
    DataMap plant = (DataMap) request.getAttribute("plant");
    List unitList = (List) request.getAttribute("unitList");
    List stockList = (List) request.getAttribute("stockList");
    String matnr = RfcUtil.alphaOut(basic.getString("MATNR"));
    String[] beskzNm = { "", "외부조달", "", "", "", "", "", "", "", "" };
%>
<html>
<head><title>자재 상세 - <%=matnr%></title></head>
<body class="popup">
<h3>[<%=matnr%>] <%=basic.getString("MAKTX")%></h3>

<table class="form">
  <tr><th>자재유형</th><td><%=basic.getString("MTART")%> <%=basic.getString("MTBEZ")%></td>
      <th>자재그룹</th><td><%=basic.getString("MATKL")%> <%=basic.getString("WGBEZ")%></td></tr>
  <tr><th>기본단위</th><td><%=basic.getString("MEINS")%></td>
      <th>생성일</th><td><%=RfcUtil.toUiDate(basic.getString("ERSDA"))%> (<%=basic.getString("ERNAM")%>)</td></tr>
  <tr><th>MRP 관리자</th><td><%=plant.getString("DISPO")%></td>
      <th>조달유형</th><td><%="E".equals(plant.getString("BESKZ")) ? "자체생산" : "F".equals(plant.getString("BESKZ")) ? "외부조달" : "혼합"%></td></tr>
  <tr><th>안전재고</th><td class="num"><%=plant.getString("EISBE")%></td>
      <th>리드타임(일)</th><td class="num"><%=plant.getString("PLIFZ")%></td></tr>
</table>

<h4>사내 관리 항목 (수정 가능)</h4>
<form name="frmZ">
  <input type="hidden" name="matnr" value="<%=matnr%>"/>
  <input type="hidden" name="_menuId" value="MM0101"/>
  규격 <input type="text" name="zzspec" value="<%=basic.getString("ZZSPEC")%>" size="40"/>
  제조사 <input type="text" name="zzmaker" value="<%=basic.getString("ZZMAKER")%>"/>
  비고 <input type="text" name="zzremark" value="<%=basic.getString("ZZREMARK")%>" size="40"/>
  <button type="button" onclick="fnSaveZ()">저장</button>
</form>

<h4>저장위치별 재고</h4>
<table class="grid">
  <tr><th>저장위치</th><th>명칭</th><th>가용</th><th>품질검사</th><th>보류</th><th>단위</th></tr>
<% for (int i = 0; i < stockList.size(); i++) { DataMap s = (DataMap) stockList.get(i); %>
  <tr>
    <td><%=s.getString("LGORT")%></td><td><%=s.getString("LGOBE")%></td>
    <td class="num"><%=RfcUtil.normalizeSign(s.getString("LABST"))%></td>
    <td class="num"><%=RfcUtil.normalizeSign(s.getString("INSME"))%></td>
    <td class="num"><%=RfcUtil.normalizeSign(s.getString("SPEME"))%></td>
    <td><%=basic.getString("MEINS")%></td>
  </tr>
<% } %>
</table>

<h4>대체 단위</h4>
<table class="grid">
  <tr><th>단위</th><th>환산</th></tr>
<% for (int i = 0; i < unitList.size(); i++) { DataMap u = (DataMap) unitList.get(i); %>
  <tr><td><%=u.getString("MEINH")%></td><td><%=u.getString("UMREZ")%> <%=u.getString("MEINH")%> = <%=u.getString("UMREN")%> <%=basic.getString("MEINS")%></td></tr>
<% } %>
</table>

<script type="text/javascript">
function fnSaveZ() {
    if (!confirm('저장하시겠습니까? (SAP 자재마스터에 바로 반영됩니다)')) return;
    gfnAjax('/mm/materialZFieldSave.do', $(document.frmZ).serialize(), function (res) {
        alert(res._msg);
    });
}
</script>
</body>
</html>
