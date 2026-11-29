<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ include file="/common/include/header.jsp" %>
<%@ page import="java.util.*, com.erp.fw.data.DataMap, com.erp.fw.rfc.RfcUtil" %>
<%
    // /pm/equipSync.do — Z_PM_EQUIP_LIST.ET_EQUI + 웹 DB 매핑 상태(WEB_EQUIP_NO, SYNC_ST NEW/SAME/DIFF)
    DataMap param = (DataMap) request.getAttribute("param");
    List sapList = (List) request.getAttribute("sapList");
%>
<html>
<head><title>SAP 설비 동기화</title></head>
<body>
<h2>SAP 설비 동기화</h2>
<form name="frm" method="post">
  <input type="hidden" name="_menuId" value="PM0301"/>
  <input type="hidden" name="searchYn" value="Y"/>
  SAP 변경일 이후 <input type="text" name="changedSince" value="<%=param.getString("changedSince")%>" size="10" class="date"/> (비우면 전체)
  <button type="button" onclick="gfnSubmit(document.frm, '/pm/equipSync.do')">SAP 조회</button>
</form>

<% if (sapList != null) { %>
<form name="frmSync">
<input type="hidden" name="_menuId" value="PM0301"/>
<table class="grid">
  <tr><th><input type="checkbox" onclick="$('[name=chkEqunr]').attr('checked', this.checked)"/></th>
      <th>SAP 설비</th><th>설비명</th><th>유형</th><th>기능위치</th><th>가동일</th><th>중요도</th><th>원가센터</th><th>SAP 상태</th><th>웹 설비번호</th><th>동기화</th></tr>
<% int nNew = 0, nDiff = 0;
   for (int i = 0; i < sapList.size(); i++) {
       DataMap s = (DataMap) sapList.get(i);
       String st = s.getString("SYNC_ST");
       if ("NEW".equals(st)) nNew++; if ("DIFF".equals(st)) nDiff++; %>
  <tr class="<%="SAME".equals(st) ? "gray" : ""%>">
    <td><% if (!"SAME".equals(st)) { %><input type="checkbox" name="chkEqunr" value="<%=s.getString("EQUNR")%>" checked/><% } %></td>
    <td><%=RfcUtil.alphaOut(s.getString("EQUNR"))%></td><td class="left"><%=s.getString("EQKTX")%></td>
    <td><%=s.getString("EQTYP")%></td><td class="left"><%=s.getString("TPLNR")%> <%=s.getString("PLTXT")%></td>
    <td><%=RfcUtil.toUiDate(s.getString("INBDT"))%></td><td><%=s.getString("ABCKZ")%></td>
    <td><%=RfcUtil.alphaOut(s.getString("KOSTL"))%></td><td><%=s.getString("STAT")%></td>
    <td><%=s.getString("WEB_EQUIP_NO")%></td>
    <td class="<%="NEW".equals(st) ? "blue" : "DIFF".equals(st) ? "red" : ""%>"><%="NEW".equals(st) ? "신규" : "DIFF".equals(st) ? "변경" : "동일"%></td>
  </tr>
<% } %>
</table>
<div>신규 <%=nNew%>건 / 변경 <%=nDiff%>건</div>
<button type="button" onclick="fnSync()">선택 반영</button>
</form>
<% } %>

<script type="text/javascript">
function fnSync() {
    if ($('[name=chkEqunr]:checked').length == 0) { alert('반영할 설비를 선택하세요.'); return; }
    if (!confirm('선택한 설비를 웹 설비마스터에 반영하시겠습니까?')) return;
    gfnAjax('/pm/equipSyncRun.do', $(document.frmSync).serialize(), function (res) {
        alert(res._msg + ' (' + res.count + '건)');
        gfnSubmit(document.frm, '/pm/equipSync.do');
    });
}
</script>
</body>
</html>
