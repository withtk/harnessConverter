<%-- [테스트] WebContent/apx3/pm/popup/equipSearchPop.jsp — WebContent/pm/popup/equipSearchPop.jsp 와 이름·경로가 같은 중복 파일 --%>
<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ page import="java.util.*, com.erp.fw.data.DataMap, com.erp.fw.context.ErpContext, com.erp.fw.context.UserInfo, com.erp.pm.dao.EquipmentDao" %>
<%--
  설비 검색 팝업. *.do 를 거치지 않고 JSP 에서 DAO 를 직접 호출한다 (초기 개발분).
  → ErpContext 를 안 거치므로 plantCd 를 여기서 직접 넣어야 한다.
--%>
<%
    String ctx = request.getContextPath();
    UserInfo user = (UserInfo) session.getAttribute(ErpContext.SESSION_USER);
    DataMap param = DataMap.fromRequest(request);
    param.put("plantCd", user.getPlantCd());

    List list = new ArrayList();
    if (param.getString("keyword").length() > 0) {
        list = new EquipmentDao().selectEquipPopList(param);
    }
%>
<html>
<head>
<title>설비 검색</title>
<script type="text/javascript" src="<%=ctx%>/common/js/jquery-1.4.2.min.js"></script>
</head>
<body>
<form name="frm" method="get" action="<%=ctx%>/apx3/pm/popup/equipSearchPop.jsp">
  설비번호/명 <input type="text" name="keyword" value="<%=param.getString("keyword")%>"/>
  <button type="submit">검색</button>
</form>

<table class="grid">
  <tr><th>설비번호</th><th>설비명</th><th>유형</th><th>위치</th></tr>
<%
    for (Iterator it = list.iterator(); it.hasNext();) {
        DataMap row = (DataMap) it.next();
%>
  <tr style="cursor:pointer" onclick="fnSelect('<%=row.getString("EQUIP_NO")%>', '<%=row.getString("EQUIP_NM")%>')">
    <td><%=row.getString("EQUIP_NO")%></td>
    <td><%=row.getString("EQUIP_NM")%></td>
    <td><%=row.getString("EQUIP_TYPE_NM")%></td>
    <td><%=row.getString("LOCATION")%></td>
  </tr>
<%
    }
%>
</table>

<script type="text/javascript">
function fnSelect(equipNo, equipNm) {
    if (opener && opener.fnSetEquip) opener.fnSetEquip(equipNo, equipNm);
    window.close();
}
</script>
</body>
</html>
