<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ include file="/common/include/header.jsp" %>
<%@ page import="java.util.*, com.erp.fw.data.DataMap, com.erp.fw.rfc.RfcUtil" %>
<%
    // /pp/confirmForm.do — Z_PP_PRODORD_DETAIL
    //   ES_HEADER: AUFNR, MATNR, MAKTX, GAMNG, IGMNG, GMEIN, STAT
    //   ET_OPER  : VORNR 공정, LTXA1 공정명, ARBPL, MGVRG 계획, LMNGA 확정수량, XMNGA 불량, VGW01~03 표준시간, LAST_OPER(X=마지막)
    //   ET_COMP  : RSPOS, MATNR, MAKTX, BDMNG 소요, ENMNG 출고, MEINS, LGORT, RGEKZ 백플러시
    //   ET_CONF  : RUECK, RMZHL, VORNR, BUDAT, LMNGA, XMNGA, ERNAM, STOKZ 취소됨
    DataMap h = (DataMap) request.getAttribute("header");
    List operList = (List) request.getAttribute("operList");
    List compList = (List) request.getAttribute("compList");
    List confList = (List) request.getAttribute("confList");
    String warn = (String) request.getAttribute("_warn");
    String aufnr = RfcUtil.alphaOut(h.getString("AUFNR"));
%>
<html>
<head><title>생산실적 - <%=aufnr%></title></head>
<body>
<h2>생산실적 [<%=aufnr%>] <%=h.getString("MAKTX")%></h2>
<% if (warn != null) { %><div class="warn"><%=warn%></div><% } %>
<div>계획 <%=h.getString("GAMNG")%> / 확정 <%=h.getString("IGMNG")%> <%=h.getString("GMEIN")%> · 상태 <%=h.getString("STAT")%></div>

<h3>공정</h3>
<table class="grid">
  <tr><th>공정</th><th>공정명</th><th>작업장</th><th>계획</th><th>확정</th><th>불량</th><th></th></tr>
<% for (int i = 0; i < operList.size(); i++) { DataMap op = (DataMap) operList.get(i); %>
  <tr>
    <td><%=op.getString("VORNR")%></td><td class="left"><%=op.getString("LTXA1")%></td><td><%=op.getString("ARBPL")%></td>
    <td class="num"><%=op.getString("MGVRG")%></td><td class="num"><%=op.getString("LMNGA")%></td><td class="num"><%=op.getString("XMNGA")%></td>
    <td><button type="button" onclick="fnSelOper('<%=op.getString("VORNR")%>', '<%=op.getString("LTXA1")%>', <%="X".equals(op.getString("LAST_OPER"))%>, '<%=op.getString("VGW01")%>', '<%=op.getString("VGW02")%>', '<%=op.getString("VGW03")%>')">선택</button></td>
  </tr>
<% } %>
</table>

<h3>실적 입력 <span id="operTitle"></span></h3>
<form name="frm">
  <input type="hidden" name="_menuId" value="PP0201"/>
  <input type="hidden" name="aufnr" value="<%=aufnr%>"/>
  <input type="hidden" name="vornr"/>
  <input type="hidden" name="meins" value="<%=h.getString("GMEIN")%>"/>
  <input type="hidden" name="finalYn" value="N"/>
  <table class="form">
    <tr><th>양품</th><td><input type="text" name="yield" size="8" class="num" required="Y" title="양품수량"/></td>
        <th>불량</th><td><input type="text" name="scrap" size="8" class="num" value="0" onchange="fnScrapChange()"/></td>
        <th>전기일</th><td><input type="text" name="budat" size="10" class="date"/></td></tr>
    <tr><th>준비(분)</th><td><input type="text" name="setupMin" size="6"/></td>
        <th>기계(분)</th><td><input type="text" name="machineMin" size="6"/></td>
        <th>인건(분)</th><td><input type="text" name="laborMin" size="6"/></td></tr>
    <tr><th>시작일</th><td><input type="text" name="startDt" size="10" class="date"/></td>
        <th>종료일</th><td><input type="text" name="endDt" size="10" class="date"/></td>
        <th>메모</th><td><input type="text" name="confText" size="30" maxlength="40"/></td></tr>
  </table>
  <div id="defectArea" style="display:none">
    <h4>불량 내역 (합계 = 불량수량)</h4>
    <table class="grid" id="defectTable">
      <tr><th>불량코드</th><th>수량</th></tr>
      <tr><td><erp:sapCodeSelect domain="ZPP_DEFECT" name="defectCd" all="Y"/></td><td><input type="text" name="defectQty" size="5"/></td></tr>
    </table>
    <button type="button" onclick="$('#defectTable').append($('#defectTable tr:last').clone())">추가</button>
  </div>
  <button type="button" onclick="fnSave()">실적 저장</button>
</form>

<h3>자재 소요</h3>
<table class="grid">
  <tr><th>항목</th><th>자재</th><th>자재명</th><th>소요</th><th>출고</th><th>단위</th><th>저장위치</th><th>백플러시</th></tr>
<% for (int i = 0; i < compList.size(); i++) { DataMap c = (DataMap) compList.get(i); %>
  <tr><td><%=c.getString("RSPOS")%></td><td><%=RfcUtil.alphaOut(c.getString("MATNR"))%></td><td class="left"><%=c.getString("MAKTX")%></td>
      <td class="num"><%=c.getString("BDMNG")%></td><td class="num"><%=c.getString("ENMNG")%></td><td><%=c.getString("MEINS")%></td>
      <td><%=c.getString("LGORT")%></td><td><%="X".equals(c.getString("RGEKZ")) ? "Y" : ""%></td></tr>
<% } %>
</table>

<h3>실적 이력</h3>
<table class="grid">
  <tr><th>확인번호</th><th>카운터</th><th>공정</th><th>전기일</th><th>양품</th><th>불량</th><th>입력자</th><th></th></tr>
<% for (int i = 0; i < confList.size(); i++) { DataMap cf = (DataMap) confList.get(i); boolean canceled = "X".equals(cf.getString("STOKZ")); %>
  <tr class="<%=canceled ? "gray" : ""%>">
    <td><%=cf.getString("RUECK")%></td><td><%=cf.getString("RMZHL")%></td><td><%=cf.getString("VORNR")%></td>
    <td><%=RfcUtil.toUiDate(cf.getString("BUDAT"))%></td><td class="num"><%=cf.getString("LMNGA")%></td><td class="num"><%=cf.getString("XMNGA")%></td>
    <td><%=cf.getString("ERNAM")%></td>
    <td><% if (!canceled) { %><button type="button" onclick="fnCancel('<%=cf.getString("RUECK")%>', '<%=cf.getString("RMZHL")%>')">취소</button><% } %></td>
  </tr>
<% } %>
</table>

<script type="text/javascript">
function fnSelOper(vornr, nm, last, vgw1, vgw2, vgw3) {
    var f = document.frm;
    f.vornr.value = vornr; f.finalYn.value = last ? 'Y' : 'N';
    f.setupMin.value = vgw1; f.machineMin.value = vgw2; f.laborMin.value = vgw3;
    $('#operTitle').text('- ' + vornr + ' ' + nm + (last ? ' (최종공정: 입고 자동처리)' : ''));
}
function fnScrapChange() { $('#defectArea').toggle(parseFloat(document.frm.scrap.value) > 0); }
function fnSave() {
    var f = document.frm;
    if (!f.vornr.value) { alert('공정을 선택하세요.'); return; }
    if (!gfnValidate(f)) return;
    var sum = 0; $('[name=defectQty]').each(function () { sum += parseFloat(this.value || 0); });
    if (parseFloat(f.scrap.value) > 0 && sum != parseFloat(f.scrap.value)) { alert('불량 내역 합계가 불량수량과 다릅니다.'); return; }
    gfnAjax('/pp/confirmSave.do', $(f).serialize(), function (res) {
        alert(res._msg + ' (' + res.rueck + '/' + res.rmzhl + ')' + (res._warn ? '\n' + res._warn : ''));
        location.reload();
    });
}
function fnCancel(rueck, rmzhl) {
    if (!confirm('실적을 취소하시겠습니까? 자동 입출고도 같이 취소됩니다.')) return;
    gfnAjax('/pp/confirmCancel.do', { rueck: rueck, rmzhl: rmzhl, _menuId: 'PP0201' }, function (res) { alert(res._msg); location.reload(); });
}
</script>
</body>
</html>
