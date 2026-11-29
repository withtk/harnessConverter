<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ include file="/common/include/header.jsp" %>
<%@ page import="java.util.*, com.erp.fw.data.DataMap, com.erp.fw.rfc.RfcUtil" %>
<%
    // /hr/attendList.do — Z_HR_ATTEND_LIST.ET_LIST + Z_HR_VACATION_BALANCE (JCo3, HR 클라이언트)
    DataMap param = (DataMap) request.getAttribute("param");
    List list = (List) request.getAttribute("attendList");
    DataMap bal = (DataMap) request.getAttribute("balance");
    String[][] statusNm = { {"10","작성"}, {"20","결재중"}, {"30","승인"}, {"80","취소"}, {"90","반려"} };
%>
<html>
<head><title>근태 신청</title></head>
<body>
<h2>근태 신청</h2>
<div class="box">
  <%=param.getString("fromDt").substring(0, 4)%>년 연차: 발생 <b><%=bal.getString("E_QUOTA")%></b>일 /
  사용 <b><%=bal.getString("E_USED")%></b>일 / 잔여 <b class="<%=Double.parseDouble(bal.getString("E_REMAIN")) < 3 ? "red" : ""%>"><%=bal.getString("E_REMAIN")%></b>일
</div>

<form name="frm" method="post">
  <input type="hidden" name="_menuId" value="HR0101"/>
  기간 <input type="text" name="fromDt" value="<%=param.getString("fromDt")%>" size="10" class="date"/> ~
       <input type="text" name="toDt" value="<%=param.getString("toDt")%>" size="10" class="date"/>
  유형 <erp:sapCodeSelect domain="ZHR_AWART" name="awart" selected="<%=param.getString(\"awart\")%>" all="Y"/>
  <% if (loginUser.isTeamLeader()) { %><label><input type="checkbox" name="teamYn" value="Y" <%="Y".equals(param.getString("teamYn")) ? "checked" : ""%>/> 팀 전체</label><% } %>
  <button type="button" onclick="gfnSubmit(document.frm, '/hr/attendList.do')">조회</button>
</form>

<table class="grid">
  <tr><th>신청번호</th><th>사번</th><th>이름</th><th>유형</th><th>기간</th><th>시간</th><th>일수</th><th>사유</th><th>상태</th><th></th></tr>
<% for (int i = 0; i < list.size(); i++) {
       DataMap r = (DataMap) list.get(i);
       String st = r.getString("ZSTATUS"), stNm = st;
       for (int k = 0; k < statusNm.length; k++) if (statusNm[k][0].equals(st)) stNm = statusNm[k][1];
       String beguz = r.getString("BEGUZ"), enduz = r.getString("ENDUZ");
       boolean hourly = !"000000".equals(beguz) && beguz.length() == 6; %>
  <tr>
    <td><%=r.getString("REQNO")%></td><td><%=RfcUtil.alphaOut(r.getString("PERNR"))%></td><td><%=r.getString("ENAME")%></td>
    <td><%=r.getString("AWART_TX")%></td>
    <td><%=RfcUtil.toUiDate(r.getString("BEGDA"))%><%=r.getString("BEGDA").equals(r.getString("ENDDA")) ? "" : " ~ " + RfcUtil.toUiDate(r.getString("ENDDA"))%></td>
    <td><%=hourly ? beguz.substring(0,2) + ":" + beguz.substring(2,4) + "~" + enduz.substring(0,2) + ":" + enduz.substring(2,4) : ""%></td>
    <td class="num"><%=hourly ? r.getString("STDAZ") + "h" : r.getString("ABWTG")%></td>
    <td class="left"><%=r.getString("ZREASON")%></td>
    <td class="<%="90".equals(st) ? "red" : ""%>"><%=stNm%></td>
    <td><% if (("10".equals(st) || "20".equals(st)) && RfcUtil.alphaOut(r.getString("PERNR")).equals(RfcUtil.alphaOut(loginUser.getEmpNo()))) { %>
        <button type="button" onclick="fnCancel('<%=r.getString("REQNO")%>')">취소</button><% } %></td>
  </tr>
<% } %>
</table>

<h3>신청</h3>
<form name="frmReq">
  <input type="hidden" name="_menuId" value="HR0101"/>
  <input type="hidden" name="reqno"/>
  유형 <erp:sapCodeSelect domain="ZHR_AWART" name="awart" onchange="fnAwartChange(this.value)"/>
  기간 <input type="text" name="begda" size="10" class="date" required="Y" title="시작일"/> ~ <input type="text" name="endda" size="10" class="date" required="Y" title="종료일"/>
  <span id="hourArea" style="display:none">시간 <input type="text" name="beguz" size="5" placeholder="09:00"/> ~ <input type="text" name="enduz" size="5" placeholder="13:00"/></span>
  <span id="destArea" style="display:none">출장지 <input type="text" name="dest" size="20"/></span>
  사유 <input type="text" name="reason" size="40" required="Y" title="사유"/>
  결재자(사번) <input type="text" name="approver" size="8" value="<%=loginUser.getManagerEmpNo()%>"/>
  <button type="button" onclick="fnSave()">신청</button>
</form>

<script type="text/javascript">
/* 근태유형: 1000 연차 1010 반차(오전) 1011 반차(오후) 1100 시간연차 2000 출장 3000 교육 */
function fnAwartChange(v) {
    $('#hourArea').toggle(v == '1100');
    $('#destArea').toggle(v == '2000');
    if (v == '1010') { document.frmReq.beguz.value = '09:00'; document.frmReq.enduz.value = '13:00'; }
    if (v == '1011') { document.frmReq.beguz.value = '14:00'; document.frmReq.enduz.value = '18:00'; }
}
function fnSave() {
    if (!gfnValidate(document.frmReq)) return;
    gfnAjax('/hr/attendSave.do', $(document.frmReq).serialize(), function (res) {
        alert(res._msg + ' (' + res.reqno + ')');
        gfnSubmit(document.frm, '/hr/attendList.do');
    });
}
function fnCancel(reqno) {
    if (!confirm('취소하시겠습니까?')) return;
    gfnAjax('/hr/attendCancel.do', { reqno: reqno, _menuId: 'HR0101' }, function (res) { alert(res._msg); gfnSubmit(document.frm, '/hr/attendList.do'); });
}
</script>
</body>
</html>
