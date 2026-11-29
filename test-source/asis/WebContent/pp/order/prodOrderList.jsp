<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ include file="/common/include/header.jsp" %>
<%@ page import="java.util.*, com.erp.fw.data.DataMap, com.erp.fw.dao.PageList, com.erp.fw.rfc.RfcUtil" %>
<%
    // /pp/orderList.do — Z_PP_PRODORD_LIST.ET_LIST
    //   AUFNR, AUART, MATNR, MAKTX, GAMNG 계획수량, IGMNG 확정수량, GMEIN, GSTRP 기본시작, GLTRP 기본종료, STAT 시스템상태, FEVOR, ARBPL
    DataMap param = (DataMap) request.getAttribute("param");
    PageList list = (PageList) request.getAttribute("orderList");
%>
<html>
<head><title>생산오더</title></head>
<body>
<h2>생산오더</h2>
<form name="frm" method="post">
  <input type="hidden" name="_menuId" value="PP0101"/>
  <input type="hidden" name="pageNo" value="<%=param.getString("pageNo")%>"/>
  기본시작 <input type="text" name="fromDt" value="<%=param.getString("fromDt")%>" size="10" class="date"/> ~
           <input type="text" name="toDt" value="<%=param.getString("toDt")%>" size="10" class="date"/>
  오더유형 <erp:sapCodeSelect domain="ZPP_AUART" name="auart" selected="<%=param.getString(\"auart\")%>" all="Y"/>
  생산관리자 <erp:sapCodeSelect domain="FEVOR" name="fevor" selected="<%=param.getString(\"fevor\")%>" all="Y"/>
  작업장 <input type="text" name="arbpl" value="<%=param.getString("arbpl")%>" size="8"/>
  자재 <input type="text" name="matnr" value="<%=param.getString("matnr")%>" size="10"/>
  상태 <select name="stat"><option value="">전체</option>
<% String[] st = {"CRTD","REL","PCNF","CNF","TECO"}; for (int i = 0; i < st.length; i++) { %>
        <option <%=st[i].equals(param.getString("stat")) ? "selected" : ""%>><%=st[i]%></option><% } %></select>
  <button type="button" onclick="fnSearch()">조회</button>
</form>

<table class="grid">
  <tr><th><input type="checkbox" onclick="$('[name=chk]').attr('checked', this.checked)"/></th>
      <th>오더</th><th>유형</th><th>자재</th><th>자재명</th><th>계획</th><th>확정</th><th>진척</th><th>시작</th><th>종료</th><th>상태</th><th>작업장</th><th></th></tr>
<% for (int i = 0; i < list.size(); i++) {
       DataMap o = (DataMap) list.get(i);
       String aufnr = RfcUtil.alphaOut(o.getString("AUFNR"));
       String stat = o.getString("STAT");
       double plan = Double.parseDouble(o.getString("GAMNG"));
       double done = Double.parseDouble(o.getString("IGMNG"));
       int pct = plan == 0 ? 0 : (int) (done * 100 / plan);
       boolean late = o.getString("GLTRP").compareTo(RfcUtil.toSapDate(com.erp.fw.util.DateUtil.today())) < 0 && stat.indexOf("CNF") < 0; %>
  <tr class="<%=late ? "red" : ""%>">
    <td><% if (stat.startsWith("CRTD")) { %><input type="checkbox" name="chk" value="<%=aufnr%>"/><% } %></td>
    <td><%=aufnr%></td><td><%=o.getString("AUART")%></td>
    <td><%=RfcUtil.alphaOut(o.getString("MATNR"))%></td><td class="left"><%=o.getString("MAKTX")%></td>
    <td class="num"><%=o.getString("GAMNG")%> <%=o.getString("GMEIN")%></td>
    <td class="num"><%=o.getString("IGMNG")%></td>
    <td><div class="bar"><div style="width:<%=Math.min(pct, 100)%>%"></div></div><%=pct%>%</td>
    <td><%=RfcUtil.toUiDate(o.getString("GSTRP"))%></td><td><%=RfcUtil.toUiDate(o.getString("GLTRP"))%></td>
    <td><%=stat%></td><td><%=o.getString("ARBPL")%></td>
    <td><% if (stat.indexOf("REL") >= 0 || stat.indexOf("PCNF") >= 0) { %>
        <button type="button" onclick="location.href=CTX+'/pp/confirmForm.do?_menuId=PP0201&aufnr=<%=aufnr%>'">실적</button><% } %></td>
  </tr>
<% } %>
</table>
<erp:paging pageList="<%=list%>" func="fnGoPage"/>
<button type="button" onclick="fnRelease()">선택 릴리즈</button>

<script type="text/javascript">
function fnSearch() { document.frm.pageNo.value = '1'; gfnSubmit(document.frm, '/pp/orderList.do'); }
function fnGoPage(n) { document.frm.pageNo.value = n; gfnSubmit(document.frm, '/pp/orderList.do'); }
function fnRelease() {
    var data = $('[name=chk]:checked').serialize();
    if (!data) { alert('릴리즈할 오더를 선택하세요.'); return; }
    gfnAjax('/pp/orderRelease.do', data + '&_menuId=PP0101', function (res) {
        var errs = $.map(res.detail, function (d) { return d.TYPE == 'E' ? d.ORDER_NUMBER.replace(/^0+/, '') + ': ' + d.MESSAGE : null; });
        alert(res._msg + (errs.length ? '\n\n실패\n' + errs.join('\n') : ''));
        fnSearch();
    });
}
</script>
</body>
</html>
