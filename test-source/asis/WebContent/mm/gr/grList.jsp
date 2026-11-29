<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ include file="/common/include/header.jsp" %>
<%@ page import="java.util.*, com.erp.fw.data.DataMap, com.erp.fw.rfc.RfcUtil" %>
<%
    // /mm/grList.do — 미입고 PO(Z_MM_PO_OPEN_LIST.ET_PO) + 입고 이력(Z_MM_GR_HISTORY.ET_HIST)
    DataMap param = (DataMap) request.getAttribute("param");
    List poList = (List) request.getAttribute("poList");
    List histList = (List) request.getAttribute("histList");
%>
<html>
<head><title>구매입고</title></head>
<body>
<h2>구매입고</h2>
<form name="frm" method="post">
  <input type="hidden" name="_menuId" value="MM0301"/>
  <table class="search">
    <tr>
      <th>구매처</th>
      <td><input type="text" name="lifnr" value="<%=param.getString("lifnr")%>" size="10"/>
          <input type="text" name="lifnrNm" value="<%=param.getString("lifnrNm")%>" readonly/>
          <button type="button" onclick="gfnPopup('/cm/vendorSearchPop.do', 'vendorPop', 700, 500)">…</button></td>
      <th>PO번호</th><td><input type="text" name="ebeln" value="<%=param.getString("ebeln")%>" size="10"/></td>
      <th>납기~</th><td><input type="text" name="dueDtTo" value="<%=param.getString("dueDtTo")%>" size="10" class="date"/></td>
      <th>입고기간</th>
      <td><input type="text" name="fromDt" value="<%=param.getString("fromDt")%>" size="10" class="date"/> ~
          <input type="text" name="toDt" value="<%=param.getString("toDt")%>" size="10" class="date"/></td>
      <td><button type="button" onclick="gfnSubmit(document.frm, '/mm/grList.do')">조회</button></td>
    </tr>
  </table>
</form>

<h3>미입고 PO</h3>
<form name="frmGr">
  <input type="hidden" name="_menuId" value="MM0301"/>
  전기일 <input type="text" name="budat" size="10" class="date"/>
  증빙일 <input type="text" name="bldat" size="10" class="date"/>
  거래명세서번호 <input type="text" name="xblnr" size="16"/>
  비고 <input type="text" name="bktxt" size="30"/>
  <table class="grid">
    <tr><th></th><th>PO</th><th>품목</th><th>자재</th><th>자재명</th><th>발주량</th><th>기입고</th><th>잔량</th><th>입고량</th><th>단위</th><th>저장위치</th><th>배치</th><th>납기</th></tr>
<% for (int i = 0; i < poList.size(); i++) {
       DataMap po = (DataMap) poList.get(i);
       String remain = RfcUtil.normalizeSign(po.getString("OPEN_QTY"));
       boolean batch = "X".equals(po.getString("XCHPF")); // 배치관리 자재 %>
    <tr>
      <td><input type="checkbox" name="chk" value="<%=i%>"/></td>
      <td><%=RfcUtil.alphaOut(po.getString("EBELN"))%><input type="hidden" name="ebeln" value="<%=po.getString("EBELN")%>"/></td>
      <td><%=RfcUtil.alphaOut(po.getString("EBELP"))%><input type="hidden" name="ebelp" value="<%=po.getString("EBELP")%>"/></td>
      <td><%=RfcUtil.alphaOut(po.getString("MATNR"))%><input type="hidden" name="matnr" value="<%=po.getString("MATNR")%>"/></td>
      <td class="left"><%=po.getString("TXZ01")%></td>
      <td class="num"><%=po.getString("MENGE")%></td>
      <td class="num"><%=po.getString("WEMNG")%></td>
      <td class="num"><%=remain%></td>
      <td><input type="text" name="grQty" value="<%=remain%>" size="6" class="num" onchange="fnCheckQty(this, <%=remain%>)"/></td>
      <td><%=po.getString("MEINS")%><input type="hidden" name="meins" value="<%=po.getString("MEINS")%>"/></td>
      <td><input type="text" name="lgort" value="<%=po.getString("LGORT")%>" size="4"/></td>
      <td><input type="text" name="charg" size="10" <%=batch ? "required=\"Y\" title=\"배치\"" : "disabled"%>/></td>
      <td class="<%=po.getString("EINDT").compareTo(RfcUtil.toSapDate(com.erp.fw.util.DateUtil.today())) < 0 ? "red" : ""%>"><%=RfcUtil.toUiDate(po.getString("EINDT"))%></td>
    </tr>
<% } %>
<% if (poList.size() == 0) { %><tr><td colspan="13" class="nodata">미입고 PO 가 없습니다.</td></tr><% } %>
  </table>
  <button type="button" onclick="fnGrCreate()">입고 처리</button>
</form>

<h3>입고 이력</h3>
<table class="grid">
  <tr><th>자재문서</th><th>연도</th><th>전기일</th><th>PO</th><th>자재</th><th>자재명</th><th>수량</th><th>이동유형</th><th>처리자</th><th></th></tr>
<% for (int i = 0; i < histList.size(); i++) {
       DataMap h = (DataMap) histList.get(i);
       boolean canceled = "X".equals(h.getString("ZCANCEL")); %>
  <tr class="<%=canceled ? "gray" : ""%>">
    <td><%=h.getString("MBLNR")%></td><td><%=h.getString("MJAHR")%></td>
    <td><%=RfcUtil.toUiDate(h.getString("BUDAT"))%></td>
    <td><%=RfcUtil.alphaOut(h.getString("EBELN"))%>-<%=RfcUtil.alphaOut(h.getString("EBELP"))%></td>
    <td><%=RfcUtil.alphaOut(h.getString("MATNR"))%></td><td class="left"><%=h.getString("MAKTX")%></td>
    <td class="num"><%=RfcUtil.normalizeSign(h.getString("MENGE"))%> <%=h.getString("MEINS")%></td>
    <td><%=h.getString("BWART")%></td><td><%=h.getString("USNAM")%></td>
    <td><% if (!canceled && "101".equals(h.getString("BWART"))) { %>
        <button type="button" onclick="fnGrCancel('<%=h.getString("MBLNR")%>', '<%=h.getString("MJAHR")%>')">취소</button><% } %></td>
  </tr>
<% } %>
</table>

<script type="text/javascript">
function fnSetVendor(lifnr, name1) { document.frm.lifnr.value = lifnr; document.frm.lifnrNm.value = name1; }

function fnCheckQty(el, remain) {
    var v = parseFloat(el.value.replace(/,/g, ''));
    if (v > remain * 1.1) { alert('잔량의 110% 를 넘을 수 없습니다 (과입고 허용치).'); el.value = remain; }
}

function fnGrCreate() {
    if ($('input[name=chk]:checked').length == 0) { alert('입고할 품목을 선택하세요.'); return; }
    if (!confirm('입고 처리하시겠습니까?')) return;
    /* 체크 안 된 행도 같이 보내고 chk 인덱스로 서버에서 골라낸다 */
    gfnAjax('/mm/grCreate.do', $(document.frmGr).serialize(), function (res) {
        alert(res._msg + '\n자재문서: ' + res.mblnr + ' / ' + res.mjahr);
        gfnSubmit(document.frm, '/mm/grList.do');
    });
}

function fnGrCancel(mblnr, mjahr) {
    if (!confirm('자재문서 ' + mblnr + ' 을(를) 취소하시겠습니까?')) return;
    gfnAjax('/mm/grCancel.do', { mblnr: mblnr, mjahr: mjahr, _menuId: 'MM0301' }, function (res) {
        alert(res._msg + ' (취소문서 ' + res.cancelDoc + ')');
        gfnSubmit(document.frm, '/mm/grList.do');
    });
}
</script>
</body>
</html>
