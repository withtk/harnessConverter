<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ include file="/common/include/header.jsp" %>
<html>
<head><title>경비 전표 등록</title></head>
<body>
<h2>경비 전표 등록</h2>
<form name="frm">
  <input type="hidden" name="_menuId" value="FI0201"/>
  <table class="form">
    <tr><th>회사</th><td><input type="text" name="bukrs" value="<%=loginUser.getCompanyCd()%>" size="4" readonly/></td>
        <th>전표유형</th><td><select name="blart"><option value="SA">일반(SA)</option><option value="KR">매입(KR)</option></select></td></tr>
    <tr><th>증빙일</th><td><input type="text" name="bldat" size="10" class="date" required="Y" title="증빙일"/></td>
        <th>전기일</th><td><input type="text" name="budat" size="10" class="date" required="Y" title="전기일"/></td></tr>
    <tr><th>적요</th><td><input type="text" name="bktxt" size="40" maxlength="25"/></td>
        <th>참조(세금계산서)</th><td><input type="text" name="xblnr" size="16"/></td></tr>
  </table>

  <h3>라인</h3>
  <table class="grid" id="lineTable">
    <tr><th>구분</th><th>차/대</th><th>계정</th><th>원가센터</th><th>거래처</th><th>금액</th><th>세금코드</th><th>과세표준</th><th>적요</th><th>지정</th><th></th></tr>
    <tr>
      <td><select name="lineType" onchange="fnTypeChange(this)"><option value="GL">비용</option><option value="TAX">부가세</option><option value="AP">거래처</option></select></td>
      <td><select name="shkzg"><option value="D">차변</option><option value="C">대변</option></select></td>
      <td><input type="text" name="hkont" size="10"/></td>
      <td><select name="kostl" class="kostl"><option value="">-</option></select></td>
      <td><input type="text" name="lifnr" size="8" disabled/></td>
      <td><input type="text" name="amount" size="12" class="num" onkeyup="fnSum()"/></td>
      <td><select name="mwskz"><option value="">-</option><option value="V1">V1 매입10%</option><option value="V0">V0 면세</option></select></td>
      <td><input type="text" name="taxBase" size="10" class="num" disabled/></td>
      <td><input type="text" name="sgtxt" size="20" maxlength="50"/></td>
      <td><input type="text" name="zuonr" size="10"/></td>
      <td><button type="button" onclick="fnDelLine(this)">-</button></td>
    </tr>
  </table>
  <button type="button" onclick="fnAddLine()">라인 추가</button>
  <div>차변 <span id="drSum">0</span> / 대변 <span id="crSum">0</span> <span id="diff" class="red"></span></div>

  <div id="checkMsg"></div>
  <div class="btns">
    <button type="button" onclick="fnCheck()">검증</button>
    <button type="button" onclick="fnPost()">전기</button>
  </div>
</form>

<script type="text/javascript">
/* 원가센터 목록 (Z_CM_COSTCENTER_LIST) 한 번 받아서 모든 행 select 에 채움 */
var kostlOptions = '';
$(function () {
    gfnAjax('/cm/costCenterList.do', { bukrs: document.frm.bukrs.value }, function (res) {
        $.each(res.kostlList, function (i, k) { kostlOptions += '<option value="' + k.KOSTL + '">' + k.KOSTL.replace(/^0+/, '') + ' ' + k.KTEXT + '</option>'; });
        $('.kostl').append(kostlOptions);
    });
});

function fnTypeChange(sel) {
    var $tr = $(sel).closest('tr'), t = sel.value;
    $tr.find('[name=lifnr]').attr('disabled', t != 'AP');
    $tr.find('[name=hkont]').attr('disabled', t == 'AP');
    $tr.find('[name=kostl]').attr('disabled', t != 'GL');
    $tr.find('[name=taxBase]').attr('disabled', t != 'TAX');
    if (t == 'AP') $tr.find('[name=shkzg]').val('C');
}
function fnAddLine() {
    var $r = $('#lineTable tr:eq(1)').clone();
    $r.find('input').val(''); $r.find('select').each(function () { this.selectedIndex = 0; });
    $('#lineTable').append($r);
}
function fnDelLine(btn) { if ($('#lineTable tr').length > 2) $(btn).closest('tr').remove(); fnSum(); }
function fnSum() {
    var dr = 0, cr = 0;
    $('#lineTable tr:gt(0)').each(function () {
        var a = parseInt(($(this).find('[name=amount]').val() || '0').replace(/,/g, ''), 10);
        if ($(this).find('[name=shkzg]').val() == 'C') cr += a; else dr += a;
    });
    $('#drSum').text(dr); $('#crSum').text(cr); $('#diff').text(dr == cr ? '' : '차이 ' + (dr - cr));
}
/* disabled 필드는 serialize 에서 빠져서 배열 인덱스가 어긋남 → 잠깐 풀고 보낸다 */
function fnData() {
    var $d = $('#lineTable :disabled').removeAttr('disabled');
    var s = $(document.frm).serialize();
    $d.attr('disabled', true);
    return s;
}
function fnCheck() {
    gfnAjax('/fi/expenseCheck.do', fnData(), function (res) {
        var html = $.map(res.messages, function (m) { return '<div class="' + (m.TYPE == 'E' ? 'red' : '') + '">[' + m.TYPE + '] ' + m.MESSAGE + '</div>'; }).join('');
        $('#checkMsg').html(html || '<div>검증 통과</div>');
    });
}
function fnPost() {
    if (!gfnValidate(document.frm)) return;
    if ($('#diff').text()) { alert('차대변 금액이 맞지 않습니다.'); return; }
    if (!confirm('전기하시겠습니까?')) return;
    gfnAjax('/fi/expensePost.do', fnData(), function (res) {
        alert(res._msg + ' 전표번호 ' + res.belnr);
        location.href = CTX + '/fi/docList.do?_menuId=FI0101';
    });
}
</script>
</body>
</html>
