<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ include file="/common/include/header.jsp" %>
<%@ page import="java.util.*, com.erp.fw.data.DataMap, com.erp.fw.rfc.RfcUtil" %>
<%
    // /mm/prForm.do — 수정이면 Z_MM_PR_DETAIL 의 ES_HEADER / ET_ITEM / ET_HISTORY
    DataMap header = (DataMap) request.getAttribute("header");
    List itemList = (List) request.getAttribute("itemList");
    List historyList = (List) request.getAttribute("historyList");
    boolean isNew = header == null;
    if (isNew) { header = new DataMap(); itemList = new ArrayList(); historyList = new ArrayList(); }
    String banfn = RfcUtil.alphaOut(header.getString("BANFN"));
    boolean editable = isNew || "10".equals(header.getString("ZSTATUS"));
%>
<html>
<head><title>구매요청 <%=isNew ? "등록" : "수정"%></title></head>
<body>
<h2>구매요청 <%=isNew ? "등록" : "[" + banfn + "] " + header.getString("ZSTATUS_TX")%></h2>

<form name="frm" method="post">
  <input type="hidden" name="_menuId" value="MM0201"/>
  <input type="hidden" name="banfn" value="<%=banfn%>"/>
  <input type="hidden" name="saveType"/>
  <table class="form">
    <tr><th>문서유형</th>
        <td><erp:sapCodeSelect domain="BSART_PR" name="bsart" selected="<%=header.getString(\"BSART\")%>"/></td>
        <th>구매그룹</th>
        <td><erp:sapCodeSelect domain="EKGRP" name="ekgrp" selected="<%=header.getString(\"EKGRP\")%>"/></td></tr>
    <tr><th>제목</th><td colspan="3"><input type="text" name="title" value="<%=header.getString("ZTITLE")%>" size="70" required="Y" title="제목"/></td></tr>
    <tr><th>비고</th><td colspan="3"><textarea name="remark" rows="3" cols="70"><%=header.getString("ZREMARK")%></textarea></td></tr>
    <tr><th>결재선</th><td colspan="3"><input type="text" name="apprLine" size="40" placeholder="사번|사번"/> (상신 시 필수)</td></tr>
  </table>

  <h3>품목</h3>
  <table class="grid" id="itemTable">
    <tr><th>No</th><th>자재</th><th>자재명</th><th>수량</th><th>단위</th><th>납기</th><th>단가</th><th>저장위치</th><th>희망업체</th><th>가용재고</th><th></th></tr>
<%
    int rows = Math.max(itemList.size(), 1);
    for (int i = 0; i < rows; i++) {
        DataMap it = i < itemList.size() ? (DataMap) itemList.get(i) : new DataMap();
%>
    <tr>
      <td><%=i + 1%><input type="hidden" name="bnfpo[]" value="<%=it.getString("BNFPO")%>"/>
          <input type="hidden" name="rowStatus[]" value="<%=it.getString("BNFPO").length() > 0 ? "U" : "I"%>"/></td>
      <td><input type="text" name="matnr[]" value="<%=RfcUtil.alphaOut(it.getString("MATNR"))%>" size="10" readonly/>
          <button type="button" onclick="fnMatPop(this)">…</button></td>
      <td><input type="text" name="maktx[]" value="<%=it.getString("TXZ01")%>" size="25" readonly/></td>
      <td><input type="text" name="menge[]" value="<%=it.getString("MENGE")%>" size="6" class="num"/></td>
      <td><input type="text" name="meins[]" value="<%=it.getString("MEINS")%>" size="3" readonly/></td>
      <td><input type="text" name="lfdat[]" value="<%=RfcUtil.toUiDate(it.getString("LFDAT"))%>" size="10" class="date"/></td>
      <td><input type="text" name="preis[]" value="<%=RfcUtil.toUiAmount(it.getString("PREIS"), "KRW")%>" size="8" class="num"/></td>
      <td><erp:sapCodeSelect domain="LGORT" name="lgort[]" selected="<%=it.getString(\"LGORT\")%>"/></td>
      <td><input type="text" name="lifnr[]" value="<%=RfcUtil.alphaOut(it.getString("LIFNR"))%>" size="8"/></td>
      <td class="num stock"></td>
      <td><button type="button" onclick="fnDelRow(this)">삭제</button></td>
    </tr>
<% } %>
  </table>
  <% if (editable) { %><button type="button" onclick="fnAddRow()">품목 추가</button><% } %>
  <div id="delRows"></div>

  <div class="btns">
    <% if (editable) { %>
    <button type="button" onclick="fnSave('SAVE')">임시저장</button>
    <button type="button" onclick="fnSave('REQ')">저장 후 상신</button>
    <% } %>
    <button type="button" onclick="location.href=CTX+'/mm/prList.do?_menuId=MM0201'">목록</button>
  </div>
</form>

<% if (historyList.size() > 0) { %>
<h3>처리 이력</h3>
<table class="grid">
  <tr><th>일시</th><th>처리자</th><th>상태</th><th>의견</th></tr>
<% for (int i = 0; i < historyList.size(); i++) { DataMap h = (DataMap) historyList.get(i); %>
  <tr><td><%=RfcUtil.toUiDate(h.getString("UDATE"))%> <%=h.getString("UTIME").length() == 6 ? h.getString("UTIME").substring(0,2) + ":" + h.getString("UTIME").substring(2,4) : ""%></td>
      <td><%=h.getString("UNAME_NM")%></td><td><%=h.getString("ZSTATUS_TX")%></td><td class="left"><%=h.getString("ZCOMMENT")%></td></tr>
<% } %>
</table>
<% } %>

<script type="text/javascript">
var curRow = null;

function fnMatPop(btn) {
    curRow = $(btn).closest('tr');
    gfnPopup('/cm/materialSearchPop.do?callback=fnSetMaterial', 'matPop', 700, 550);
}

/* materialSearchPop.jsp 가 opener.fnSetMaterial(matnr, maktx, meins, labst) 호출 */
function fnSetMaterial(matnr, maktx, meins, labst) {
    curRow.find('input[name="matnr[]"]').val(matnr);
    curRow.find('input[name="maktx[]"]').val(maktx);
    curRow.find('input[name="meins[]"]').val(meins);
    var $stock = curRow.find('.stock');
    gfnAjax('/mm/stockCheck.do', { matnr: matnr, meins: meins, _menuId: 'MM0201' }, function (res) {
        $stock.text(res.availQty);
    });
}

function fnAddRow() {
    var $last = $('#itemTable tr:last');
    var $row = $last.clone();
    $row.find('input').val('');
    $row.find('input[name="rowStatus[]"]').val('I');
    $row.find('.stock').text('');
    $last.after($row);
}

/* 기존 품목 삭제는 UPDKZ=D 로 다시 보내야 SAP 에서 지워진다 */
function fnDelRow(btn) {
    var $tr = $(btn).closest('tr');
    var bnfpo = $tr.find('input[name="bnfpo[]"]').val();
    if (bnfpo) {
        $('#delRows').append('<input type="hidden" name="bnfpo[]" value="' + bnfpo + '"/>'
            + '<input type="hidden" name="rowStatus[]" value="D"/>'
            + '<input type="hidden" name="matnr[]" value="' + $tr.find('input[name="matnr[]"]').val() + '"/>'
            + '<input type="hidden" name="menge[]" value="0"/><input type="hidden" name="meins[]" value=""/>'
            + '<input type="hidden" name="lfdat[]" value=""/><input type="hidden" name="preis[]" value="0"/>'
            + '<input type="hidden" name="lgort[]" value=""/><input type="hidden" name="lifnr[]" value=""/>');
    }
    if ($('#itemTable tr').length > 2) $tr.remove();
    else $tr.find('input').val('');
}

function fnSave(type) {
    if (!gfnValidate(document.frm)) return;
    if (type == 'REQ' && document.frm.apprLine.value == '') { alert('결재선을 입력하세요.'); return; }
    if (!confirm(type == 'REQ' ? '저장 후 결재 상신하시겠습니까?' : '저장하시겠습니까?')) return;
    document.frm.saveType.value = type;
    gfnAjax('/mm/prSave.do', $(document.frm).serialize(), function (res) {
        alert(res._msg + (res._warn ? '\n' + res._warn : ''));
        location.href = CTX + '/mm/prForm.do?_menuId=MM0201&banfn=' + res.banfn;
    });
}
</script>
</body>
</html>
