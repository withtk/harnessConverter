<%-- [테스트] WebContent/apx3/pm/wo/woRegist.jsp — WebContent/pm/wo/woRegist.jsp 와 이름·경로가 같은 중복 파일 --%>
<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ include file="/apx3/common/include/header.jsp" %>
<%@ page import="com.erp.fw.data.DataMap" %>
<%
    DataMap equip = (DataMap) request.getAttribute("equip");
    if (equip == null) equip = new DataMap();
%>
<html>
<head><title>작업지시 등록</title></head>
<body>
<h2>작업지시 등록</h2>

<form name="frm" method="post">
  <input type="hidden" name="_menuId" value="A3PM0201"/>
  <table class="form">
    <tr>
      <th>설비</th>
      <td>
        <input type="text" name="equipNo" value="<%=equip.getString("EQUIP_NO")%>" readonly required="Y" title="설비"/>
        <input type="text" name="equipNm" value="<%=equip.getString("EQUIP_NM")%>" readonly/>
        <button type="button" onclick="gfnPopup('/apx3/pm/popup/equipSearchPop.jsp', 'equipPop', 600, 500)">검색</button>
      </td>
    </tr>
    <tr><th>구분</th><td><erp:codeSelect group="PM004" name="woTypeCd"/></td></tr>
    <tr><th>제목</th><td><input type="text" name="title" size="60" required="Y" title="제목"/></td></tr>
    <tr><th>내용</th><td><textarea name="contents" rows="5" cols="60"></textarea></td></tr>
    <tr><th>작업자ID</th><td><input type="text" name="workerId" value="<%=loginUser.getUserId()%>"/></td></tr>
    <tr><th>계획일</th><td><input type="text" name="planDt" maxlength="10" required="Y" title="계획일"/></td></tr>
  </table>

  <h3>소요 부품</h3>
  <table class="grid" id="partTable">
    <tr><th>부품코드</th><th>수량</th><th></th></tr>
    <tr>
      <td><input type="text" name="partCd[]"/></td>
      <td><input type="text" name="partQty[]" size="5"/></td>
      <td><button type="button" onclick="fnDelRow(this)">삭제</button></td>
    </tr>
  </table>
  <button type="button" onclick="fnAddRow()">부품 추가</button>

  <div class="btns">
    <button type="button" onclick="fnSave()">등록</button>
    <button type="button" onclick="history.back()">취소</button>
  </div>
</form>

<script type="text/javascript">
/* 설비 검색 팝업(equipSearchPop.jsp)이 opener.fnSetEquip 으로 호출 */
function fnSetEquip(equipNo, equipNm) {
    document.frm.equipNo.value = equipNo;
    document.frm.equipNm.value = equipNm;
}

function fnAddRow() {
    var $last = $('#partTable tr:last');
    var $row = $last.clone();
    $row.find('input').val('');
    $last.after($row);
}

function fnDelRow(btn) {
    if ($('#partTable tr').length <= 2) { $(btn).closest('tr').find('input').val(''); return; }
    $(btn).closest('tr').remove();
}

function fnSave() {
    if (!gfnValidate(document.frm)) return;
    if (!confirm('작업지시를 등록하면 설비 상태가 "정비중"으로 바뀝니다. 등록하시겠습니까?')) return;
    gfnSubmit(document.frm, '/apx3/pm/woRegist.do');
}
</script>
</body>
</html>
