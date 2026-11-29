<%-- [테스트] 두 번째 apx3 위치(WEB-INF/jsp/apx3) 공통 상단 — 이름이 같은 header.jsp 가 WebContent/apx3/common/include/ 에도 있다 --%>
<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ page import="com.erp.fw.context.ErpContext, com.erp.fw.context.UserInfo" %>
<%@ taglib prefix="c" uri="http://java.sun.com/jsp/jstl/core" %>
<%@ taglib prefix="erp" uri="/WEB-INF/tld/erp.tld" %>
<%
    String ctx = request.getContextPath();
    UserInfo loginUser = (UserInfo) session.getAttribute(ErpContext.SESSION_USER);
%>
<link rel="stylesheet" type="text/css" href="<%=ctx%>/common/css/erp.css"/>
<script type="text/javascript" src="<%=ctx%>/common/js/jquery-1.4.2.min.js"></script>
<script type="text/javascript" src="<%=ctx%>/common/js/erp-common.js"></script>
<script type="text/javascript">
    var CTX = '<%=ctx%>';
    var LOGIN_PLANT = '<%=loginUser == null ? "" : loginUser.getPlantCd()%>';
</script>
