<%-- [테스트] apx3 품질(qm) 모듈의 equip/equipList.jsp — WebContent/apx3/pm/equip/equipList.jsp 와 파일 이름이 같다. include 는 상대 경로 --%>
<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ include file="../include/header.jsp" %>
<%@ page import="java.util.*, com.erp.fw.data.DataMap, com.erp.fw.dao.PageList" %>
<%
    // /apx3/qm/equipList.do (EquipmentCommand.equipList) 가 넘긴 값
    DataMap param = (DataMap) request.getAttribute("param");
    PageList list = (PageList) request.getAttribute("equipList");
%>
<html>
<head><title>검사 설비 마스터</title></head>
<body>
<h2>검사 설비 마스터</h2>

<form name="frm" method="post">
  <input type="hidden" name="_menuId" value="A3QM0101"/>
  <input type="hidden" name="pageNo" value="<%=param.getString("pageNo")%>"/>
  <table class="search">
    <tr>
      <th>검사 설비명</th>
      <td><input type="text" name="equipNm" value="<%=param.getString("equipNm")%>" onkeydown="if(event.keyCode==13) fnSearch();"/></td>
      <th>검사 설비유형</th>
      <td><erp:codeSelect group="PM001" name="equipTypeCd" selected="<%=param.getString(\"equipTypeCd\")%>" all="Y"/></td>
      <th>상태</th>
      <td><erp:codeSelect group="PM002" name="statusCd" selected="<%=param.getString(\"statusCd\")%>" all="Y"/></td>
      <td><button type="button" onclick="fnSearch()">조회</button></td>
    </tr>
  </table>
</form>

<div>총 <%=list.getTotalCount()%>건</div>
<script type="text/javascript">var equipRows = []; /* 행 클릭 시 수정폼에 채울 값 */</script>
<table class="grid">
  <tr>
    <th>검사 설비번호</th><th>검사 설비명</th><th>유형</th><th>상태</th><th>위치</th><th>관리부서</th><th>설치일</th><th>차기점검</th><th></th>
  </tr>
<%
    if (list.size() == 0) {
%>
  <tr><td colspan="9" class="nodata">조회된 데이터가 없습니다.</td></tr>
<%
    }
    for (int i = 0; i < list.size(); i++) {
        DataMap row = (DataMap) list.get(i);
        String status = row.getString("STATUS_CD");
%>
  <tr onclick="fnEdit(<%=i%>)" style="cursor:pointer">
    <td><%=row.getString("EQUIP_NO")%></td>
    <td><%=row.getString("EQUIP_NM")%></td>
    <td><%=row.getString("EQUIP_TYPE_NM")%></td>
    <td class="<%="20".equals(status) ? "red" : ""%>"><%=row.getString("STATUS_NM")%></td>
    <td><%=row.getString("LOCATION")%></td>
    <td><%=row.getString("MGR_DEPT_NM")%></td>
    <td><%=row.getString("INSTALL_DT")%></td>
    <td><%=row.getString("NEXT_PM_DT")%></td>
    <td>
      <% if (!"30".equals(status) && !"90".equals(status)) { %>
      <button type="button" onclick="event.cancelBubble=true; fnOpenWo('<%=row.getString("EQUIP_NO")%>')">품질 작업지시</button>
      <% } %>
    </td>
  </tr>
  <script>
    equipRows[<%=i%>] = { equipNo:'<%=row.getString("EQUIP_NO")%>', equipNm:'<%=row.getString("EQUIP_NM")%>',
      equipTypeCd:'<%=row.getString("EQUIP_TYPE_CD")%>', location:'<%=row.getString("LOCATION")%>',
      pmCycleDay:'<%=row.getString("PM_CYCLE_DAY")%>' };
  </script>
<%
    }
%>
</table>
<erp:paging pageList="<%=list%>" func="fnGoPage"/>

<h3>검사 설비 등록/수정</h3>
<form name="frmEdit">
  <input type="hidden" name="equipNo"/>
  검사 설비명 <input type="text" name="equipNm" required="Y" title="검사 설비명"/>
  유형 <erp:codeSelect group="PM001" name="equipTypeCd"/>
  위치 <input type="text" name="location"/>
  점검주기(일) <input type="text" name="pmCycleDay" required="Y" title="점검주기"/>
  관리부서 <input type="text" name="mgrDeptCd"/>
  설치일 <input type="text" name="installDt" maxlength="10"/>
  <button type="button" onclick="fnNew()">신규</button>
  <button type="button" onclick="fnSave()">저장</button>
</form>

<script type="text/javascript">
function fnSearch() {
    document.frm.pageNo.value = '1';
    gfnSubmit(document.frm, '/apx3/qm/equipList.do');
}

function fnGoPage(pageNo) {
    document.frm.pageNo.value = pageNo;
    gfnSubmit(document.frm, '/apx3/qm/equipList.do');
}

function fnEdit(i) {
    var r = equipRows[i], f = document.frmEdit;
    for (var k in r) if (f[k]) f[k].value = r[k];
}

function fnNew() {
    document.frmEdit.reset();
    document.frmEdit.equipNo.value = '';
}

function fnSave() {
    if (!gfnValidate(document.frmEdit)) return;
    if (!confirm('저장하시겠습니까?')) return;
    gfnAjax('/apx3/qm/equipSave.do', $(document.frmEdit).serialize() + '&_menuId=PM0101', function (res) {
        alert(res._msg);
        fnSearch();
    });
}

function fnOpenWo(equipNo) {
    location.href = CTX + '/apx3/qm/woRegistForm.do?_menuId=PM0201&equipNo=' + equipNo;
}
</script>
</body>
</html>
