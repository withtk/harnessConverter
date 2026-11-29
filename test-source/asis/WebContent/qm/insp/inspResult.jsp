<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ include file="/common/include/header.jsp" %>
<%@ page import="java.util.*, com.erp.fw.data.DataMap, com.erp.fw.rfc.RfcUtil" %>
<%
    // /qm/inspResultForm.do — Z_QM_INSPLOT_DETAIL (ES_LOT, ET_CHAR)
    DataMap lot = (DataMap) request.getAttribute("lot");
    List charList = (List) request.getAttribute("charList");
    String prueflos = RfcUtil.alphaOut(lot.getString("PRUEFLOS"));
    boolean decided = lot.getString("VCODE").length() > 0;
%>
<html>
<head><title>검사 결과 - <%=prueflos%></title></head>
<body>
<h2>검사 결과 [<%=prueflos%>]</h2>
<table class="form">
  <tr><th>자재</th><td><%=RfcUtil.alphaOut(lot.getString("MATNR"))%> <%=lot.getString("MAKTX")%></td>
      <th>배치</th><td><%=lot.getString("CHARG")%></td></tr>
  <tr><th>로트수량</th><td><%=lot.getString("LOSMENGE")%> <%=lot.getString("MENGENEINH")%></td>
      <th>샘플수</th><td><%=lot.getString("GESSTICHPR")%></td></tr>
  <tr><th>업체</th><td><%=lot.getString("NAME1")%></td>
      <th>입고문서</th><td><%=lot.getString("MBLNR")%></td></tr>
</table>

<form name="frm">
  <input type="hidden" name="_menuId" value="QM0101"/>
  <input type="hidden" name="prueflos" value="<%=prueflos%>"/>
  <table class="grid">
    <tr><th>특성</th><th>항목</th><th>하한</th><th>목표</th><th>상한</th><th>단위</th><th>측정값/판정</th><th>비고</th><th>결과</th></tr>
<% for (int i = 0; i < charList.size(); i++) {
       DataMap c = (DataMap) charList.get(i);
       boolean quant = "X".equals(c.getString("QUANTITAET")); %>
    <tr>
      <td><%=c.getString("MERKNR")%><input type="hidden" name="merknr" value="<%=c.getString("MERKNR")%>"/></td>
      <td class="left"><%=c.getString("KURZTEXT")%></td>
      <td class="num"><%=quant ? c.getString("TOLERANZUN") : ""%></td>
      <td class="num"><%=quant ? c.getString("SOLLWERT") : ""%></td>
      <td class="num"><%=quant ? c.getString("TOLERANZOB") : ""%></td>
      <td><%=c.getString("MASSEINHSW")%></td>
      <td><% if (quant) { %>
            <input type="text" name="messwert" value="<%=c.getString("MESSWERT")%>" size="8" class="num"
                   onchange="fnJudge(this, '<%=c.getString("TOLERANZUN")%>', '<%=c.getString("TOLERANZOB")%>')" <%=decided ? "readonly" : ""%>/>
            <input type="hidden" name="code1" value=""/>
          <% } else { %>
            <input type="hidden" name="messwert" value=""/>
            <select name="code1" <%=decided ? "disabled" : ""%>><option value="">-</option>
              <option value="OK" <%="OK".equals(c.getString("CODE1")) ? "selected" : ""%>>양호</option>
              <option value="NG" <%="NG".equals(c.getString("CODE1")) ? "selected" : ""%>>불량</option></select>
          <% } %></td>
      <td><input type="text" name="remark" value="<%=c.getString("REMARK")%>" size="20"/></td>
      <td class="judge"><%="R".equals(c.getString("MBEWERTG")) ? "<span class='red'>NG</span>" : "A".equals(c.getString("MBEWERTG")) ? "OK" : ""%></td>
    </tr>
<% } %>
  </table>
  <% if (!decided) { %><button type="button" onclick="fnSave()">결과 저장</button><% } %>
</form>

<h3>사용 결정</h3>
<% if (decided) { %>
  <div>판정: <b><%=lot.getString("VCODE")%></b> <%=lot.getString("VTEXT")%> (<%=lot.getString("VNAME")%>, <%=RfcUtil.toUiDate(lot.getString("VDATUM"))%>)</div>
<% } else { %>
<form name="frmUd">
  <input type="hidden" name="_menuId" value="QM0101"/>
  <input type="hidden" name="prueflos" value="<%=prueflos%>"/>
  <label><input type="radio" name="vcode" value="A"/>합격</label>
  <label><input type="radio" name="vcode" value="R"/>불합격(반품)</label>
  <label><input type="radio" name="vcode" value="S"/>특채</label>
  사유 <input type="text" name="vtext" size="40" maxlength="40"/>
  <button type="button" onclick="fnUd()">결정</button>
</form>
<% } %>

<script type="text/javascript">
function fnJudge(el, lo, hi) {
    var v = parseFloat(el.value), ng = (lo !== '' && v < parseFloat(lo)) || (hi !== '' && v > parseFloat(hi));
    $(el).closest('tr').find('.judge').html(ng ? "<span class='red'>NG</span>" : 'OK');
}
function fnSave() {
    gfnAjax('/qm/inspResultSave.do', $(document.frm).serialize(), function (res) {
        alert(res._msg);
        $('input[name=vcode][value=' + res.suggestVcode + ']').attr('checked', true);
    });
}
function fnUd() {
    var v = $('input[name=vcode]:checked').val();
    if (!v) { alert('판정을 선택하세요.'); return; }
    if (v != 'A' && !document.frmUd.vtext.value) { alert('사유를 입력하세요.'); return; }
    if (!confirm('사용결정 후에는 변경할 수 없습니다. 진행하시겠습니까?')) return;
    gfnAjax('/qm/usageDecision.do', $(document.frmUd).serialize(), function (res) {
        alert(res._msg + (res.mblnr ? '\n재고이동 문서: ' + res.mblnr : ''));
        location.href = CTX + '/qm/inspList.do?_menuId=QM0101';
    });
}
</script>
</body>
</html>
