<%-- [테스트] WEB-INF/jsp/apx3/pm/wo/woList.jsp — WebContent/apx3/pm/wo/woList.jsp, WebContent/pm/wo/woList.jsp 와 이름이 같다 --%>
<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<jsp:include page="/WEB-INF/jsp/apx3/common/header.jsp"/>
<%-- 2단계 개발분: 스크립틀릿 대신 JSTL/EL 사용. woList 는 DataMap 목록이라 키가 컬럼명(대문자) --%>
<html>
<head><title>작업지시 현황</title></head>
<body>
<h2>작업지시 현황</h2>

<form name="frm" method="post">
  <input type="hidden" name="_menuId" value="A3VPM0201"/>
  계획일 <input type="text" name="fromDt" value="${param.fromDt}" size="10"/> ~
         <input type="text" name="toDt" value="${param.toDt}" size="10"/>
  상태 <erp:codeSelect group="PM003" name="woStatusCd" selected="${param.woStatusCd}" all="Y"/>
  <button type="button" onclick="gfnSubmit(document.frm, '/apx3/v/pm/woList.do')">조회</button>
  <button type="button" onclick="location.href=CTX+'/apx3/v/pm/woRegistForm.do?_menuId=PM0201'">작업지시 등록</button>
</form>

<table class="grid">
  <tr>
    <th>작업지시번호</th><th>설비</th><th>구분</th><th>제목</th><th>작업자</th>
    <th>계획일</th><th>완료일</th><th>부품</th><th>상태</th><th></th>
  </tr>
  <c:if test="${empty woList}">
    <tr><td colspan="10" class="nodata">조회된 데이터가 없습니다.</td></tr>
  </c:if>
  <c:forEach items="${woList}" var="wo">
  <tr>
    <td>${wo.WO_NO}</td>
    <td>${wo.EQUIP_NO} ${wo.EQUIP_NM}</td>
    <td>${wo.WO_TYPE_NM}</td>
    <td><c:out value="${wo.TITLE}"/></td>
    <td>${wo.WORKER_NM}</td>
    <td>${wo.PLAN_DT}</td>
    <td>${wo.DONE_DT}</td>
    <td>${wo.PART_CNT}건</td>
    <td>${wo.WO_STATUS_NM}</td>
    <td>
      <c:if test="${wo.WO_STATUS_CD == '20'}">
        <button type="button" onclick="fnComplete('${wo.WO_NO}')">완료</button>
      </c:if>
    </td>
  </tr>
  </c:forEach>
</table>

<script type="text/javascript">
function fnComplete(woNo) {
    var result = prompt('작업 결과를 입력하세요.', '');
    if (result === null) return;
    gfnAjax('/apx3/v/pm/woComplete.do', { woNo: woNo, result: result, _menuId: 'PM0201' }, function (res) {
        alert(res._msg);
        gfnSubmit(document.frm, '/apx3/v/pm/woList.do');
    });
}
</script>
</body>
</html>
