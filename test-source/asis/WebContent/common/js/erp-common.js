/*
 * ERP 공통 스크립트 (전 화면 header.jsp 에서 로드)
 *  - gfnSubmit  : 폼 전송 (CTX 붙임)
 *  - gfnAjax    : *.do 를 _ajax=Y 로 호출, 응답 {_status, _msg, ...}
 *  - gfnPopup   : 가운데 팝업
 *  - gfnValidate: required="Y" title="항목명" 속성 검사
 */

function gfnSubmit(form, url) {
    form.action = CTX + url;
    form.method = 'post';
    form.submit();
}

function gfnAjax(url, data, callback) {
    if (typeof data === 'string') data += '&_ajax=Y';
    else data = $.extend({}, data, { _ajax: 'Y' });

    $.ajax({
        url: CTX + url,
        type: 'POST',
        data: data,
        dataType: 'json',
        success: function (res) {
            if (res._status === 'ERROR') {
                alert(res._msg || '처리 중 오류가 발생했습니다.');
                return;
            }
            if (callback) callback(res);
        },
        error: function (xhr) {
            if (xhr.status === 401) {
                alert('세션이 만료되었습니다. 다시 로그인하세요.');
                top.location.href = CTX + '/common/login.jsp';
                return;
            }
            alert('서버 통신 오류 (' + xhr.status + ')');
        }
    });
}

function gfnPopup(url, name, w, h) {
    var left = (screen.width - w) / 2, top = (screen.height - h) / 2;
    return window.open(CTX + url, name,
        'width=' + w + ',height=' + h + ',left=' + left + ',top=' + top + ',scrollbars=yes,resizable=yes');
}

function gfnValidate(form) {
    var els = form.elements;
    for (var i = 0; i < els.length; i++) {
        var el = els[i];
        if (el.getAttribute('required') === 'Y' && $.trim(el.value) === '') {
            alert((el.getAttribute('title') || el.name) + '은(는) 필수 입력입니다.');
            el.focus();
            return false;
        }
    }
    return true;
}

/** 1234567 → 1,234,567 */
function gfnFormatNum(v) {
    return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}
