<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ include file="/common/include/header.jsp" %>
<%@ page import="java.util.*, com.erp.fw.data.DataMap" %>
<%
    // /sd/dlvList.do (DeliveryCommand — JCO 직접 호출, 날짜는 Command 에서 이미 yyyy-MM-dd 로 바뀌어 옴)
    // dueList: Z_SD_DELIVERY_DUE_LIST.ET_DUE (VBELN, POSNR, KUNNR, NAME1, MATNR, ARKTX, KWMENG, VRKME, EDATU, LGORT)
    // dlvList: ET_DLV (VBELN 납품, VBELN_SO, KUNNR, NAME1, LFDAT, WBSTK 출고상태, WADAT_IST)
    DataMap param = (DataMap) request.getAttribute("param");
    List dueList = (List) request.getAttribute("dueList");
    List dlvList = (List) request.getAttribute("dlvList");
%>
<html>
<head><title>출하 관리</title></head>
<body>
<h2>출하 관리</h2>
<form name="frm" method="post">
  <input type="hidden" name="_menuId" value="SD0301"/>
  출하지점 <erp:sapCodeSelect domain="VSTEL" name="vstel" selected="<%=param.getString(\"vstel\")%>"/>
  출하예정일 <input type="text" name="dueDt" value="<%=param.getString("dueDt")%>" size="10" class="date"/>
  판매처 <input type="text" name="kunnr" value="<%=param.getString("kunnr")%>" size="10"/>
  <button type="button" onclick="gfnSubmit(document.frm, '/sd/dlvList.do')">조회</button>
</form>

<h3>출하 대상 수주</h3>
<table class="grid">
  <tr><th></th><th>수주</th><th>품목</th><th>판매처</th><th>자재</th><th>자재명</th><th>수량</th><th>납기</th><th>저장위치</th></tr>
<% String prev = "";
   for (int i = 0; i < dueList.size(); i++) {
       DataMap d = (DataMap) dueList.get(i);
       String vb = d.getString("VBELN");
       boolean first = !vb.equals(prev); prev = vb; %>
  <tr class="<%=first ? "" : "sub"%>">
    <td><% if (first) { %><input type="checkbox" name="chkVbeln" value="<%=vb%>"/><% } %></td>
    <td><%=first ? vb.replaceFirst("^0+", "") : ""%></td>
    <td><%=d.getString("POSNR").replaceFirst("^0+", "")%></td>
    <td class="left"><%=first ? d.getString("NAME1") : ""%></td>
    <td><%=d.getString("MATNR").replaceFirst("^0+", "")%></td>
    <td class="left"><%=d.getString("ARKTX")%></td>
    <td class="num"><%=d.getString("KWMENG")%> <%=d.getString("VRKME")%></td>
    <td><%=d.getString("EDATU")%></td>
    <td><%=d.getString("LGORT")%></td>
  </tr>
<% } %>
</table>
<button type="button" onclick="fnDlvCreate()">납품 생성</button>

<h3>납품 문서</h3>
<table class="grid">
  <tr><th>납품번호</th><th>수주</th><th>판매처</th><th>납품일</th><th>출고상태</th><th>출고일</th><th></th></tr>
<% for (int i = 0; i < dlvList.size(); i++) {
       DataMap d = (DataMap) dlvList.get(i);
       boolean posted = "C".equals(d.getString("WBSTK")); %>
  <tr>
    <td><%=d.getString("VBELN").replaceFirst("^0+", "")%></td>
    <td><%=d.getString("VBELN_SO").replaceFirst("^0+", "")%></td>
    <td class="left"><%=d.getString("NAME1")%></td>
    <td><%=d.getString("LFDAT")%></td>
    <td><%=posted ? "출고완료" : "미출고"%></td>
    <td><%=d.getString("WADAT_IST")%></td>
    <td><% if (!posted) { %><button type="button" onclick="fnPgi('<%=d.getString("VBELN")%>')">출고</button>
        <% } else { %><button type="button" onclick="fnPgiCancel('<%=d.getString("VBELN")%>')">출고취소</button><% } %></td>
  </tr>
<% } %>
</table>

<script type="text/javascript">
function fnDlvCreate() {
    var data = $('input[name=chkVbeln]:checked').serialize();
    if (!data) { alert('수주를 선택하세요.'); return; }
    gfnAjax('/sd/dlvCreate.do', data + '&vstel=' + document.frm.vstel.value + '&dueDt=' + document.frm.dueDt.value + '&_menuId=SD0301', function (res) {
        var msg = '생성: ' + res.created.length + '건';
        if (res.failed.length) msg += '\n실패:\n' + res.failed.join('\n');
        alert(msg);
        gfnSubmit(document.frm, '/sd/dlvList.do');
    });
}
function fnPgi(vbeln) {
    var wadat = prompt('출고일 (yyyy-MM-dd)', document.frm.dueDt.value);
    if (!wadat) return;
    gfnAjax('/sd/pgiPost.do', { vbeln: vbeln, wadat: wadat, _menuId: 'SD0301' }, function (res) {
        alert(res._msg + ' 자재문서 ' + res.mblnr);
        gfnSubmit(document.frm, '/sd/dlvList.do');
    });
}
function fnPgiCancel(vbeln) {
    if (!confirm('출고를 취소하시겠습니까?')) return;
    gfnAjax('/sd/pgiCancel.do', { vbeln: vbeln, _menuId: 'SD0301' }, function (res) {
        alert(res._msg);
        gfnSubmit(document.frm, '/sd/dlvList.do');
    });
}
</script>
</body>
</html>
