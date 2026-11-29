package com.erp.fw.rfc;

/**
 * SAP ↔ 화면 값 변환.
 *  - 날짜: SAP DATS(YYYYMMDD, 빈 값 "00000000") ↔ 화면 yyyy-MM-dd
 *  - ALPHA: 숫자 키(MATNR 18자리, KUNNR/LIFNR 10자리, VBELN/AUFNR 10~12자리)는 앞 0 채움 / 제거
 *  - 금액: SAP CURR 는 소수점 2자리 고정. KRW 는 SAP 내부값이 1/100 이라 화면에 보낼 때 ×100 (TCURX)
 *  - 수량 부호: SAP 는 음수를 "123-" 처럼 뒤에 붙여 보낼 때가 있다
 */
public class RfcUtil {

    public static String toSapDate(String uiDate) {
        if (uiDate == null || uiDate.length() == 0) return "00000000";
        return uiDate.replaceAll("-", "").replaceAll("\\.", "");
    }

    public static String toUiDate(String sapDate) {
        if (sapDate == null || sapDate.length() != 8 || "00000000".equals(sapDate)) return "";
        return sapDate.substring(0, 4) + "-" + sapDate.substring(4, 6) + "-" + sapDate.substring(6, 8);
    }

    /** CONVERSION_EXIT_ALPHA_INPUT 흉내. 숫자로만 된 경우만 0 채움 */
    public static String alphaIn(String v, int len) {
        if (v == null) return "";
        v = v.trim();
        if (v.length() == 0 || !v.matches("\\d+")) return v;
        StringBuffer sb = new StringBuffer();
        for (int i = v.length(); i < len; i++) sb.append('0');
        return sb.append(v).toString();
    }

    /** CONVERSION_EXIT_ALPHA_OUTPUT 흉내 */
    public static String alphaOut(String v) {
        if (v == null) return "";
        v = v.trim();
        if (!v.matches("\\d+")) return v;
        String s = v.replaceFirst("^0+", "");
        return s.length() == 0 ? "0" : s;
    }

    public static String matnrIn(String v) { return alphaIn(v, 18); }
    public static String kunnrIn(String v) { return alphaIn(v, 10); }
    public static String lifnrIn(String v) { return alphaIn(v, 10); }
    public static String vbelnIn(String v) { return alphaIn(v, 10); }
    public static String aufnrIn(String v) { return alphaIn(v, 12); }

    /** KRW 등 소수 없는 통화는 SAP 내부 금액 × 100 이 실제 금액 */
    public static String toUiAmount(String sapAmt, String waers) {
        if (sapAmt == null || sapAmt.trim().length() == 0) return "0";
        String s = normalizeSign(sapAmt);
        if ("KRW".equals(waers) || "JPY".equals(waers)) {
            return new java.math.BigDecimal(s).multiply(new java.math.BigDecimal(100)).setScale(0, java.math.BigDecimal.ROUND_HALF_UP).toString();
        }
        return s;
    }

    public static String toSapAmount(String uiAmt, String waers) {
        if (uiAmt == null || uiAmt.trim().length() == 0) return "0";
        String s = uiAmt.replaceAll(",", "");
        if ("KRW".equals(waers) || "JPY".equals(waers)) {
            return new java.math.BigDecimal(s).divide(new java.math.BigDecimal(100), 2, java.math.BigDecimal.ROUND_HALF_UP).toString();
        }
        return s;
    }

    /** "123.000-" → "-123.000" */
    public static String normalizeSign(String v) {
        v = v.trim();
        if (v.endsWith("-")) return "-" + v.substring(0, v.length() - 1);
        return v;
    }

    /** SAP 체크박스(X/공백) ↔ 화면 Y/N */
    public static String toSapFlag(String yn) { return "Y".equals(yn) ? "X" : ""; }
    public static String toUiFlag(String x) { return "X".equals(x) ? "Y" : "N"; }
}
