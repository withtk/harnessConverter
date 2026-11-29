<%-- [테스트] WEB-INF/jsp/apx3/sm/user/userList.jsp — apx3 에만 있는 화면 --%>
<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<jsp:include page="/WEB-INF/jsp/apx3/common/header.jsp"/>
<html>
<head><title>사용자 목록</title></head>
<body>
<h2>사용자 목록</h2>
<form name="frm" method="post">
  <input type="hidden" name="_menuId" value="A3SM0101"/>
  이름 <input type="text" name="userNm" value="${param.userNm}"/>
  <button type="button" onclick="gfnSubmit(document.frm, '/apx3/sm/userList.do')">조회</button>
</form>
<table border="1">
  <tr><th>사번</th><th>이름</th><th>부서</th></tr>
  <c:forEach var="u" items="${list}">
    <tr><td>${u.USER_ID}</td><td>${u.USER_NM}</td><td>${u.DEPT_NM}</td></tr>
  </c:forEach>
</table>
</body>
</html>
