<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ include file="/common/include/header.jsp" %>
<%@ page import="java.util.*, com.erp.fw.data.DataMap, com.erp.fw.dao.PageList, com.erp.fw.rfc.RfcUtil" %>
<%
    // /fi/docList.do — Z_FI_DOC_LIST.ET_LIST (BUKRS, BELNR, GJAHR, BLART, BLDAT, BUDAT, BKTXT, XBLNR, DMBTR, WAERS, USNAM, STBLG 역분개번호)
    DataMap param = (DataMap) request.getAttribute("param");
    PageList list = (PageList) request.getAttribute("docList");
%>
<html>
<head><title>전표 조회</title></head>
<body>
<h2>전표 조회</h2>
<form name="frm" method="post">
  <input type="hidden" name="_menuId" value="FI0101"/>
  <input type="hidden" name="pageNo" value="<%=param.getString("pageNo")%>"/>
  회사 <input type="text" name="bukrs" value="<%=param.getString("bukrs")%>" size="4"/>
  연도 <input type="text" name="gjahr" value="<%=param.getString("gjahr")%>" size="4"/>
  전기일 <input type="text" name="fromDt" value="<%=param.getString("fromDt")%>" size="10" class="date"/> ~
         <input type="text" name="toDt" value="<%=param.getString("toDt")%>" size="10" class="date"/>
  전표유형 <erp:sapCodeSelect domain="BLART" name="blart" selected="<%=param.getString(\"blart\")%>" all="Y"/>
  원가센터 <input type="text" name="kostl" value="<%=param.getString("kostl")%>" size="10"/>
  <label><input type="checkbox" name="onlyMineYn" value="Y" <%="Y".equals(param.getString("onlyMineYn")) ? "checked" : ""%>/>내 전표</label>
  <button type="button" onclick="fnSearch()">조회</button>
  <button type="button" onclick="location.href=CTX+'/fi/expenseForm.do?_menuId=FI0201'">경비 등록</button>
</form>

<table class="grid">
  <tr><th>전표번호</th><th>연도</th><th>유형</th><th>증빙일</th><th>전기일</th><th>적요</th><th>참조</th><th>금액</th><th>입력자</th><th>역분개</th><th></th></tr>
<% for (int i = 0; i < list.size(); i++) {
       DataMap d = (DataMap) list.get(i);
       String belnr = d.getString("BELNR");
       boolean reversed = d.getString("STBLG").length() > 0; %>
  <tr onclick="fnDetail('<%=d.getString("BUKRS")%>', '<%=belnr%>', '<%=d.getString("GJAHR")%>')" class="<%=reversed ? "gray" : ""%>" style="cursor:pointer">
    <td><%=belnr%></td><td><%=d.getString("GJAHR")%></td><td><%=d.getString("BLART")%></td>
    <td><%=RfcUtil.toUiDate(d.getString("BLDAT"))%></td><td><%=RfcUtil.toUiDate(d.getString("BUDAT"))%></td>
    <td class="left"><%=d.getString("BKTXT")%></td><td><%=d.getString("XBLNR")%></td>
    <td class="num"><%=RfcUtil.toUiAmount(d.getString("DMBTR"), d.getString("WAERS"))%></td>
    <td><%=d.getString("USNAM")%></td><td><%=d.getString("STBLG")%></td>
    <td><% if (!reversed && d.getString("USNAM").equalsIgnoreCase(loginUser.getUserId())) { %>
        <button type="button" onclick="event.cancelBubble=true; fnReverse('<%=d.getString("BUKRS")%>', '<%=belnr%>', '<%=d.getString("GJAHR")%>')">역분개</button><% } %></td>
  </tr>
<% } %>
</table>
<erp:paging pageList="<%=list%>" func="fnGoPage"/>

<h3>전표 라인</h3>
<table class="grid" id="lineTable">
  <tr><th>No</th><th>차/대</th><th>계정</th><th>계정명</th><th>원가센터</th><th>거래처</th><th>금액</th><th>세금</th><th>적요</th></tr>
</table>

<script type="text/javascript">
function fnSearch() { document.frm.pageNo.value = '1'; gfnSubmit(document.frm, '/fi/docList.do'); }
function fnGoPage(n) { document.frm.pageNo.value = n; gfnSubmit(document.frm, '/fi/docList.do'); }
function fnDetail(bukrs, belnr, gjahr) {
    gfnAjax('/fi/docDetail.do', { bukrs: bukrs, belnr: belnr, gjahr: gjahr, _menuId: 'FI0101' }, function (res) {
        var $t = $('#lineTable'); $t.find('tr:gt(0)').remove();
        $.each(res.items, function (i, it) {
            /* ET_ITEM: BUZEI, SHKZG(S/H), HKONT, TXT50, KOSTL, LIFNR, KUNNR, DMBTR, MWSKZ, SGTXT — 금액은 KRW ×100 */
            var amt = Math.round(parseFloat(it.DMBTR) * 100);
            $t.append('<tr><td>' + it.BUZEI + '</td><td>' + (it.SHKZG == 'S' ? '차변' : '대변') + '</td><td>' + it.HKONT.replace(/^0+/, '')
                + '</td><td>' + it.TXT50 + '</td><td>' + it.KOSTL.replace(/^0+/, '') + '</td><td>' + (it.LIFNR || it.KUNNR).replace(/^0+/, '')
                + '</td><td class="num">' + amt + '</td><td>' + it.MWSKZ + '</td><td>' + it.SGTXT + '</td></tr>');
        });
    });
}
function fnReverse(bukrs, belnr, gjahr) {
    var revDt = prompt('역분개 전기일 (yyyy-MM-dd)', '');
    if (revDt === null) return;
    gfnAjax('/fi/docReverse.do', { bukrs: bukrs, belnr: belnr, gjahr: gjahr, revDt: revDt, _menuId: 'FI0101' }, function (res) {
        alert(res._msg + ' 역분개 전표 ' + res.revBelnr);
        fnSearch();
    });
}
</script>
</body>
</html>
