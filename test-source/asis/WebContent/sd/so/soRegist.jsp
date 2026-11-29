<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ include file="/common/include/header.jsp" %>
<%@ page import="java.util.*, com.erp.fw.data.DataMap, com.erp.fw.rfc.RfcUtil" %>
<%
    // /sd/soForm.do — 수정이면 Z_SD_SO_DETAIL (ES_HEADER, ET_ITEM, ET_TEXT)
    DataMap h = (DataMap) request.getAttribute("header");
    List items = (List) request.getAttribute("itemList");
    boolean isNew = h == null;
    if (isNew) { h = new DataMap(); items = new ArrayList(); }
    String vbeln = RfcUtil.alphaOut(h.getString("VBELN"));
    boolean closed = "C".equals(h.getString("GBSTK"));
%>
<html>
<head><title>수주 <%=isNew ? "등록" : vbeln%></title></head>
<body>
<h2>수주 <%=isNew ? "등록" : "[" + vbeln + "]"%></h2>
<form name="frm">
  <input type="hidden" name="_menuId" value="SD0201"/>
  <input type="hidden" name="vbeln" value="<%=vbeln%>"/>
  <table class="form">
    <tr>
      <th>오더유형</th>
      <td><% if (isNew) { %><erp:sapCodeSelect domain="ZSD_AUART" name="auart"/><% } else { %><%=h.getString("AUART")%><input type="hidden" name="auart" value="<%=h.getString("AUART")%>"/><% } %></td>
      <th>영업조직/유통/제품군</th>
      <td><input type="text" name="vkorg" value="<%=h.getString("VKORG").length() == 0 ? loginUser.getSalesOrg() : h.getString("VKORG")%>" size="4" <%=isNew ? "" : "readonly"%>/>
          <input type="text" name="vtweg" value="<%=h.getString("VTWEG").length() == 0 ? "10" : h.getString("VTWEG")%>" size="2" <%=isNew ? "" : "readonly"%>/>
          <input type="text" name="spart" value="<%=h.getString("SPART").length() == 0 ? "00" : h.getString("SPART")%>" size="2" <%=isNew ? "" : "readonly"%>/></td>
    </tr>
    <tr>
      <th>판매처</th>
      <td><input type="text" name="kunnr" value="<%=RfcUtil.alphaOut(h.getString("KUNNR"))%>" size="10" required="Y" title="판매처" <%=isNew ? "" : "readonly"%>/>
          <input type="text" name="name1" value="<%=h.getString("NAME1")%>" readonly/></td>
      <th>납품처</th>
      <td><input type="text" name="kunwe" value="<%=RfcUtil.alphaOut(h.getString("KUNWE"))%>" size="10" <%=isNew ? "" : "readonly"%>/> (비우면 판매처)</td>
    </tr>
    <tr>
      <th>고객 PO</th><td><input type="text" name="bstkd" value="<%=h.getString("BSTKD")%>" size="20"/></td>
      <th>납기요청일</th><td><input type="text" name="vdatu" value="<%=RfcUtil.toUiDate(h.getString("VDATU"))%>" size="10" class="date" required="Y" title="납기요청일"/></td>
    </tr>
    <tr>
      <th>지급조건</th><td><erp:sapCodeSelect domain="ZTERM" name="zterm" selected="<%=h.getString(\"ZTERM\")%>"/></td>
      <th>금액</th><td class="num" id="totAmt"><%=RfcUtil.toUiAmount(h.getString("NETWR"), h.getString("WAERS"))%> <%=h.getString("WAERS")%></td>
    </tr>
  </table>

  <h3>품목</h3>
  <table class="grid" id="itemTable">
    <tr><th>품목</th><th>자재</th><th>자재명</th><th>수량</th><th>단위</th><th>단가(수기)</th><th>순액</th><th>플랜트</th><th>저장위치</th><th>납품상태</th><th>거부</th><th></th></tr>
<% int n = Math.max(items.size(), 1);
   for (int i = 0; i < n; i++) {
       DataMap it = i < items.size() ? (DataMap) items.get(i) : new DataMap();
       boolean rejected = it.getString("ABGRU").length() > 0;
       boolean delivered = "C".equals(it.getString("LFSTA")); %>
    <tr class="<%=rejected ? "gray" : ""%>">
      <td><%=RfcUtil.alphaOut(it.getString("POSNR"))%><input type="hidden" name="posnr" value="<%=it.getString("POSNR")%>"/>
          <input type="hidden" name="updkz" value="<%=it.getString("POSNR").length() > 0 ? "U" : "I"%>"/></td>
      <td><input type="text" name="matnr" value="<%=RfcUtil.alphaOut(it.getString("MATNR"))%>" size="10" <%=it.getString("POSNR").length() > 0 ? "readonly" : ""%>/>
          <% if (it.getString("POSNR").length() == 0) { %><button type="button" onclick="fnMatPop(this)">…</button><% } %></td>
      <td><input type="text" name="arktx" value="<%=it.getString("ARKTX")%>" readonly/></td>
      <td><input type="text" name="kwmeng" value="<%=it.getString("KWMENG")%>" size="6" class="num" <%=delivered || rejected ? "readonly" : ""%>/></td>
      <td><input type="text" name="vrkme" value="<%=it.getString("VRKME")%>" size="3" readonly/></td>
      <td><input type="text" name="netpr" value="" size="8" class="num" placeholder="<%=RfcUtil.toUiAmount(it.getString("NETPR"), h.getString("WAERS"))%>"/></td>
      <td class="num netwr"><%=RfcUtil.toUiAmount(it.getString("NETWR"), h.getString("WAERS"))%></td>
      <td><input type="text" name="werks" value="<%=it.getString("WERKS").length() == 0 ? loginUser.getPlantCd() : it.getString("WERKS")%>" size="4"/></td>
      <td><input type="text" name="lgort" value="<%=it.getString("LGORT")%>" size="4"/></td>
      <td><%=it.getString("LFSTA")%></td>
      <td><%=it.getString("ABGRU")%></td>
      <td><% if (!delivered && !rejected) { %><button type="button" onclick="fnDelRow(this)">삭제</button><% } %></td>
    </tr>
<% } %>
  </table>
  <% if (!closed) { %><button type="button" onclick="fnAddRow()">품목 추가</button><% } %>

  <div class="btns">
    <button type="button" onclick="fnSimulate()">금액 계산</button>
    <% if (!closed) { %><button type="button" onclick="fnSave()">저장</button><% } %>
    <% if (!isNew && !closed) { %><button type="button" onclick="fnDelete()">삭제</button><% } %>
    <button type="button" onclick="location.href=CTX+'/sd/soList.do?_menuId=SD0201'">목록</button>
  </div>
</form>

<script type="text/javascript">
var curRow;
function fnMatPop(btn) { curRow = $(btn).closest('tr'); gfnPopup('/cm/materialSearchPop.do', 'matPop', 700, 550); }
function fnSetMaterial(matnr, maktx, meins) {
    curRow.find('[name=matnr]').val(matnr); curRow.find('[name=arktx]').val(maktx); curRow.find('[name=vrkme]').val(meins);
}
function fnAddRow() {
    var $r = $('#itemTable tr:last').clone();
    $r.find('input').val('').removeAttr('readonly');
    $r.find('[name=updkz]').val('I');
    $r.find('[name=werks]').val(LOGIN_PLANT);
    $r.find('.netwr').text('');
    $('#itemTable').append($r);
}
/* 기존 품목은 행을 숨기고 UPDKZ=D 로 보낸다 */
function fnDelRow(btn) {
    var $tr = $(btn).closest('tr');
    if ($tr.find('[name=posnr]').val()) { $tr.find('[name=updkz]').val('D'); $tr.hide(); }
    else if ($('#itemTable tr').length > 2) $tr.remove();
}
function fnSimulate() {
    gfnAjax('/sd/soSimulate.do', $(document.frm).serialize(), function (res) {
        var tot = 0;
        $.each(res.items, function (i, it) {
            $('#itemTable tr').eq(i + 1).find('.netwr').text(it.NET_VALUE_UI);
            tot += parseInt(it.NET_VALUE_UI, 10);
        });
        $('#totAmt').text(tot + ' KRW');
        var warn = $.map(res.messages, function (m) { return m.TYPE == 'W' ? m.MESSAGE : null; });
        if (warn.length) alert(warn.join('\n'));
    });
}
function fnSave() {
    if (!gfnValidate(document.frm)) return;
    if (!confirm('저장하시겠습니까? SAP 수주가 바로 생성/변경됩니다.')) return;
    gfnAjax('/sd/soSave.do', $(document.frm).serialize(), function (res) {
        alert(res._msg + ' (' + res.vbeln + ')');
        location.href = CTX + '/sd/soForm.do?_menuId=SD0201&vbeln=' + res.vbeln;
    });
}
function fnDelete() {
    if (!confirm('삭제하시겠습니까? 납품된 품목이 있으면 나머지 품목만 거부 처리됩니다.')) return;
    gfnAjax('/sd/soDelete.do', { vbeln: document.frm.vbeln.value, _menuId: 'SD0201' }, function (res) {
        alert(res._msg);
        location.href = CTX + '/sd/soList.do?_menuId=SD0201';
    });
}
</script>
</body>
</html>
