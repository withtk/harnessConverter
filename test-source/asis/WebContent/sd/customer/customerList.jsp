<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ include file="/common/include/header.jsp" %>
<%@ page import="java.util.*, com.erp.fw.data.DataMap, com.erp.fw.dao.PageList, com.erp.fw.rfc.RfcUtil" %>
<%
    // /sd/customerList.do — Z_SD_CUSTOMER_LIST + (선택 시) Z_SD_CUSTOMER_DETAIL
    DataMap param = (DataMap) request.getAttribute("param");
    PageList list = (PageList) request.getAttribute("custList");
    DataMap cust = (DataMap) request.getAttribute("cust");
    List contactList = (List) request.getAttribute("contactList");
%>
<html>
<head><title>거래처 관리</title></head>
<body>
<h2>거래처 관리</h2>
<form name="frm" method="post">
  <input type="hidden" name="_menuId" value="SD0101"/>
  <input type="hidden" name="pageNo" value="<%=param.getString("pageNo")%>"/>
  <input type="hidden" name="kunnr" value="<%=param.getString("kunnr")%>"/>
  영업조직 <erp:sapCodeSelect domain="VKORG" name="vkorg" selected="<%=param.getString(\"vkorg\")%>"/>
  거래처명 <input type="text" name="name1" value="<%=param.getString("name1")%>"/>
  영업담당 <input type="text" name="salesEmp" value="<%=param.getString("salesEmp")%>" size="8"/>
  <button type="button" onclick="fnSearch()">조회</button>
</form>

<div style="float:left; width:58%">
<table class="grid">
  <tr><th>코드</th><th>거래처명</th><th>사업자번호</th><th>지역</th><th>여신한도</th><th>미수</th><th>사용률</th><th>영업담당</th></tr>
<% for (int i = 0; i < list.size(); i++) {
       DataMap c = (DataMap) list.get(i);
       String k = RfcUtil.alphaOut(c.getString("KUNNR"));
       double limit = Double.parseDouble(RfcUtil.toUiAmount(c.getString("KLIMK"), "KRW"));
       double ar = Double.parseDouble(RfcUtil.toUiAmount(c.getString("SKFOR"), "KRW"));
       int rate = limit == 0 ? 0 : (int) (ar * 100 / limit); %>
  <tr onclick="fnSelect('<%=k%>')" class="<%=k.equals(param.getString("kunnr")) ? "selected" : ""%> <%=c.getString("AUFSD").length() > 0 ? "gray" : ""%>" style="cursor:pointer">
    <td><%=k%></td><td class="left"><%=c.getString("NAME1")%><%=c.getString("AUFSD").length() > 0 ? " (보류)" : ""%></td>
    <td><%=c.getString("STCD2")%></td><td><%=c.getString("ORT01")%></td>
    <td class="num"><%=(long) limit%></td><td class="num"><%=(long) ar%></td>
    <td class="num <%=rate >= 90 ? "red" : ""%>"><%=rate%>%</td>
    <td><%=c.getString("ZZSALES_EMP_NM")%></td>
  </tr>
<% } %>
</table>
<erp:paging pageList="<%=list%>" func="fnGoPage"/>
</div>

<div style="float:right; width:40%">
<% if (cust != null) { %>
<h3>[<%=RfcUtil.alphaOut(cust.getString("KUNNR"))%>] <%=cust.getString("NAME1")%></h3>
<form name="frmExt">
  <input type="hidden" name="_menuId" value="SD0101"/>
  <input type="hidden" name="kunnr" value="<%=cust.getString("KUNNR")%>"/>
  <input type="hidden" name="vkorg" value="<%=param.getString("vkorg")%>"/>
  <table class="form">
    <tr><th>주소</th><td><%=cust.getString("PSTLZ")%> <%=cust.getString("ORT01")%> <%=cust.getString("STRAS")%></td></tr>
    <tr><th>대표자</th><td><%=cust.getString("J_1KFREPRE")%></td></tr>
    <tr><th>업태/종목</th><td><%=cust.getString("J_1KFTBUS")%> / <%=cust.getString("J_1KFTIND")%></td></tr>
    <tr><th>영업담당</th><td><input type="text" name="salesEmp" value="<%=cust.getString("ZZSALES_EMP")%>" size="8"/> <%=cust.getString("ZZSALES_EMP_NM")%></td></tr>
    <tr><th>등급</th><td><select name="grade"><% String[] g = {"A","B","C","D"}; for (int i = 0; i < g.length; i++) { %>
        <option <%=g[i].equals(cust.getString("ZZGRADE")) ? "selected" : ""%>><%=g[i]%></option><% } %></select></td></tr>
    <tr><th>메모</th><td><textarea name="memo" rows="3" cols="40"><%=cust.getString("ZZMEMO")%></textarea></td></tr>
  </table>
  <h4>담당자</h4>
  <table class="grid" id="contactTable">
    <tr><th>이름</th><th>전화</th><th>이메일</th><th></th></tr>
<% for (int i = 0; i < contactList.size(); i++) { DataMap ct = (DataMap) contactList.get(i); %>
    <tr><td><input type="hidden" name="cSeq" value="<%=ct.getString("SEQNO")%>"/><input type="hidden" name="cFlag" value=""/>
            <input type="text" name="cName" value="<%=ct.getString("NAMEV")%>" size="8"/></td>
        <td><input type="text" name="cTel" value="<%=ct.getString("TELF1")%>" size="12"/></td>
        <td><input type="text" name="cEmail" value="<%=ct.getString("SMTP_ADDR")%>"/></td>
        <td><button type="button" onclick="$(this).closest('tr').hide().find('[name=cFlag]').val('D')">삭제</button></td></tr>
<% } %>
  </table>
  <button type="button" onclick="fnAddContact()">담당자 추가</button>
  <button type="button" onclick="fnSaveExt()">저장</button>
</form>
<% } %>
</div>

<script type="text/javascript">
function fnSearch() { document.frm.pageNo.value = '1'; document.frm.kunnr.value = ''; gfnSubmit(document.frm, '/sd/customerList.do'); }
function fnGoPage(n) { document.frm.pageNo.value = n; gfnSubmit(document.frm, '/sd/customerList.do'); }
function fnSelect(k) { document.frm.kunnr.value = k; gfnSubmit(document.frm, '/sd/customerList.do'); }
function fnAddContact() {
    $('#contactTable').append('<tr><td><input type="hidden" name="cSeq" value=""/><input type="hidden" name="cFlag" value="I"/>'
        + '<input type="text" name="cName" size="8"/></td><td><input type="text" name="cTel" size="12"/></td>'
        + '<td><input type="text" name="cEmail"/></td><td></td></tr>');
}
function fnSaveExt() {
    gfnAjax('/sd/customerExtSave.do', $(document.frmExt).serialize(), function (res) { alert(res._msg); fnSelect(document.frm.kunnr.value); });
}
</script>
</body>
</html>
