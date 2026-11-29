<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ include file="/common/include/header.jsp" %>
<%@ page import="java.util.*, com.erp.fw.data.DataMap, com.erp.fw.dao.PageList, com.erp.fw.rfc.RfcUtil" %>
<%
    // /sd/soList.do — Z_SD_SO_LIST.ET_LIST (VBELN, AUART, ERDAT, KUNNR, NAME1, BSTKD, VDATU, NETWR, WAERS, GBSTK, LFSTK, ERNAM)
    DataMap param = (DataMap) request.getAttribute("param");
    PageList list = (PageList) request.getAttribute("soList");
    Map gbstkNm = new HashMap();
    gbstkNm.put("A", "미처리"); gbstkNm.put("B", "부분처리"); gbstkNm.put("C", "완료"); gbstkNm.put("", "-");
%>
<html>
<head><title>수주 조회</title></head>
<body>
<h2>수주 조회</h2>
<form name="frm" method="post">
  <input type="hidden" name="_menuId" value="SD0201"/>
  <input type="hidden" name="pageNo" value="<%=param.getString("pageNo")%>"/>
  <table class="search">
    <tr>
      <th>영업조직</th><td><erp:sapCodeSelect domain="VKORG" name="vkorg" selected="<%=param.getString(\"vkorg\")%>"/></td>
      <th>유통경로</th><td><erp:sapCodeSelect domain="VTWEG" name="vtweg" selected="<%=param.getString(\"vtweg\")%>" all="Y"/></td>
      <th>오더유형</th><td><erp:sapCodeSelect domain="ZSD_AUART" name="auart" selected="<%=param.getString(\"auart\")%>" all="Y"/></td>
    </tr>
    <tr>
      <th>생성일</th>
      <td><input type="text" name="fromDt" value="<%=param.getString("fromDt")%>" size="10" class="date"/> ~
          <input type="text" name="toDt" value="<%=param.getString("toDt")%>" size="10" class="date"/></td>
      <th>판매처</th>
      <td><input type="text" name="kunnr" id="kunnr" value="<%=param.getString("kunnr")%>" size="10"/>
          <input type="text" name="kunnrNm" id="kunnrNm" value="<%=param.getString("kunnrNm")%>" onkeyup="fnCustAuto(this)"/></td>
      <th>상태</th>
      <td><select name="gbstk"><option value="">전체</option>
            <option value="A" <%="A".equals(param.getString("gbstk")) ? "selected" : ""%>>미처리</option>
            <option value="B" <%="B".equals(param.getString("gbstk")) ? "selected" : ""%>>부분처리</option>
            <option value="C" <%="C".equals(param.getString("gbstk")) ? "selected" : ""%>>완료</option></select>
          <label><input type="checkbox" name="onlyMineYn" value="Y" <%="Y".equals(param.getString("onlyMineYn")) ? "checked" : ""%>/>내가 등록</label></td>
      <td><button type="button" onclick="fnSearch()">조회</button>
          <button type="button" onclick="location.href=CTX+'/sd/soForm.do?_menuId=SD0201'">신규</button>
          <button type="button" onclick="fnExcel()">엑셀</button></td>
    </tr>
  </table>
</form>
<div id="custAuto" class="auto" style="display:none"></div>

<div>총 <%=list.getTotalCount()%>건</div>
<table class="grid">
  <tr><th>수주번호</th><th>유형</th><th>생성일</th><th>판매처</th><th>고객PO</th><th>납기요청</th><th>금액</th><th>상태</th><th>납품</th><th>등록자</th></tr>
<% long sum = 0;
   for (int i = 0; i < list.size(); i++) {
       DataMap row = (DataMap) list.get(i);
       String vbeln = RfcUtil.alphaOut(row.getString("VBELN"));
       String amt = RfcUtil.toUiAmount(row.getString("NETWR"), row.getString("WAERS"));
       sum += Long.parseLong(amt.indexOf('.') > 0 ? amt.substring(0, amt.indexOf('.')) : amt); %>
  <tr>
    <td><a href="<%=ctx%>/sd/soForm.do?_menuId=SD0201&vbeln=<%=vbeln%>"><%=vbeln%></a></td>
    <td><%=row.getString("AUART")%></td>
    <td><%=RfcUtil.toUiDate(row.getString("ERDAT"))%></td>
    <td class="left">[<%=RfcUtil.alphaOut(row.getString("KUNNR"))%>] <%=row.getString("NAME1")%></td>
    <td><%=row.getString("BSTKD")%></td>
    <td><%=RfcUtil.toUiDate(row.getString("VDATU"))%></td>
    <td class="num"><%=amt%> <%=row.getString("WAERS")%></td>
    <td><%=gbstkNm.get(row.getString("GBSTK"))%></td>
    <td><%=gbstkNm.get(row.getString("LFSTK"))%></td>
    <td><%=row.getString("ERNAM")%></td>
  </tr>
<% } %>
  <tr class="sum"><td colspan="6">페이지 합계</td><td class="num"><%=sum%></td><td colspan="3"></td></tr>
</table>
<erp:paging pageList="<%=list%>" func="fnGoPage"/>

<script type="text/javascript">
function fnSearch() { document.frm.pageNo.value = '1'; gfnSubmit(document.frm, '/sd/soList.do'); }
function fnGoPage(n) { document.frm.pageNo.value = n; gfnSubmit(document.frm, '/sd/soList.do'); }
function fnExcel() { gfnSubmit(document.frm, '/sd/soListExcel.do'); }

var autoTimer = null;
function fnCustAuto(el) {
    clearTimeout(autoTimer);
    if (el.value.length < 2) { $('#custAuto').hide(); return; }
    autoTimer = setTimeout(function () {
        gfnAjax('/cm/customerSearch.do', { name1: el.value, vkorg: document.frm.vkorg.value }, function (res) {
            var html = '';
            $.each(res.custList, function (i, c) {
                var k = c.KUNNR.replace(/^0+/, '');
                html += '<div onclick="fnPickCust(\'' + k + '\',\'' + c.NAME1 + '\')">[' + k + '] ' + c.NAME1 + '</div>';
            });
            $('#custAuto').html(html).show();
        });
    }, 300);
}
function fnPickCust(k, n) { $('#kunnr').val(k); $('#kunnrNm').val(n); $('#custAuto').hide(); }
</script>
</body>
</html>
