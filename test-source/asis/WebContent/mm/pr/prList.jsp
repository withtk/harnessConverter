<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ include file="/common/include/header.jsp" %>
<%@ page import="java.util.*, com.erp.fw.data.DataMap, com.erp.fw.dao.PageList, com.erp.fw.rfc.RfcUtil" %>
<%
    // /mm/prList.do — Z_MM_PR_LIST.ET_LIST (BANFN, BADAT, ZTITLE, AFNAM, AFNAM_NM, ZSTATUS, ZSTATUS_TX, ITEM_CNT, TOT_AMT, WAERS, ZAPPR_NO)
    DataMap param = (DataMap) request.getAttribute("param");
    PageList list = (PageList) request.getAttribute("prList");
%>
<html>
<head><title>구매요청</title></head>
<body>
<h2>구매요청</h2>
<form name="frm" method="post">
  <input type="hidden" name="_menuId" value="MM0201"/>
  <input type="hidden" name="pageNo" value="<%=param.getString("pageNo")%>"/>
  <table class="search">
    <tr>
      <th>요청일</th>
      <td><input type="text" name="fromDt" value="<%=param.getString("fromDt")%>" size="10" class="date"/> ~
          <input type="text" name="toDt" value="<%=param.getString("toDt")%>" size="10" class="date"/></td>
      <th>요청번호</th><td><input type="text" name="banfn" value="<%=param.getString("banfn")%>" size="10"/></td>
      <th>상태</th>
      <td><select name="prStatus">
            <option value="">전체</option>
            <option value="10" <%="10".equals(param.getString("prStatus")) ? "selected" : ""%>>작성</option>
            <option value="20" <%="20".equals(param.getString("prStatus")) ? "selected" : ""%>>상신</option>
            <option value="30" <%="30".equals(param.getString("prStatus")) ? "selected" : ""%>>승인</option>
            <option value="40" <%="40".equals(param.getString("prStatus")) ? "selected" : ""%>>PO생성</option>
            <option value="90" <%="90".equals(param.getString("prStatus")) ? "selected" : ""%>>반려</option>
          </select></td>
      <td><label><input type="checkbox" name="onlyMineYn" value="Y" <%="Y".equals(param.getString("onlyMineYn")) ? "checked" : ""%>/> 내 요청만</label></td>
      <td><button type="button" onclick="fnSearch()">조회</button>
          <button type="button" onclick="location.href=CTX+'/mm/prForm.do?_menuId=MM0201'">신규</button></td>
    </tr>
  </table>
</form>

<div>총 <%=list.getTotalCount()%>건</div>
<table class="grid">
  <tr><th><input type="checkbox" onclick="$('input[name=chk]').attr('checked', this.checked)"/></th>
      <th>요청번호</th><th>요청일</th><th>제목</th><th>요청자</th><th>품목수</th><th>금액</th><th>상태</th><th>결재번호</th></tr>
<% for (int i = 0; i < list.size(); i++) {
       DataMap row = (DataMap) list.get(i);
       String banfn = RfcUtil.alphaOut(row.getString("BANFN"));
       String st = row.getString("ZSTATUS"); %>
  <tr>
    <td><% if ("10".equals(st)) { %><input type="checkbox" name="chk" value="<%=banfn%>"/><% } %></td>
    <td><a href="<%=ctx%>/mm/prForm.do?_menuId=MM0201&banfn=<%=banfn%>"><%=banfn%></a></td>
    <td><%=RfcUtil.toUiDate(row.getString("BADAT"))%></td>
    <td class="left"><%=row.getString("ZTITLE")%></td>
    <td><%=row.getString("AFNAM_NM")%></td>
    <td class="num"><%=row.getString("ITEM_CNT")%></td>
    <td class="num"><%=RfcUtil.toUiAmount(row.getString("TOT_AMT"), row.getString("WAERS"))%></td>
    <td class="<%="90".equals(st) ? "red" : ""%>"><%=row.getString("ZSTATUS_TX")%></td>
    <td><%=row.getString("ZAPPR_NO")%></td>
  </tr>
<% } %>
<% if (list.size() == 0) { %><tr><td colspan="9" class="nodata">조회된 데이터가 없습니다.</td></tr><% } %>
</table>
<erp:paging pageList="<%=list%>" func="fnGoPage"/>
<button type="button" onclick="fnDelete()">선택 삭제</button>

<script type="text/javascript">
function fnSearch() { document.frm.pageNo.value = '1'; gfnSubmit(document.frm, '/mm/prList.do'); }
function fnGoPage(n) { document.frm.pageNo.value = n; gfnSubmit(document.frm, '/mm/prList.do'); }

/* RFC 는 1건씩만 삭제 가능해서 순차 호출 */
function fnDelete() {
    var $chk = $('input[name=chk]:checked');
    if ($chk.length == 0) { alert('삭제할 요청을 선택하세요.'); return; }
    if (!confirm($chk.length + '건을 삭제하시겠습니까?')) return;
    var list = $chk.map(function () { return this.value; }).get();
    var fail = [];
    (function next(i) {
        if (i >= list.length) {
            alert(fail.length == 0 ? '삭제되었습니다.' : '실패: ' + fail.join(', '));
            fnSearch();
            return;
        }
        $.ajax({ url: CTX + '/mm/prDelete.do', type: 'POST', dataType: 'json',
                 data: { banfn: list[i], _menuId: 'MM0201', _ajax: 'Y' },
                 success: function (res) { if (res._status == 'ERROR') fail.push(list[i] + '(' + res._msg + ')'); next(i + 1); },
                 error: function () { fail.push(list[i]); next(i + 1); } });
    })(0);
}
</script>
</body>
</html>
