package com.erp.common.code;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;

/** 전체 기동(local 프로필 H2) → MyBatis 매퍼 → API 응답까지 한 번에 확인 */
@SpringBootTest
@AutoConfigureMockMvc
class CodeControllerTest {

    @Autowired
    MockMvc mvc;

    @Test
    void 공통코드_조회() throws Exception {
        mvc.perform(get("/api/common/codes/PM002"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.length()").value(4))
                .andExpect(jsonPath("$.data[0].groupCd").value("PM002"))
                .andExpect(jsonPath("$.data[0].codeNm").value("가동"))
                .andExpect(jsonPath("$.data[0].sortOrd").value(1));
    }

    @Test
    void 스웨거_스펙() throws Exception {
        mvc.perform(get("/v3/api-docs"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.info.title").value("ERP PM API"))
                .andExpect(jsonPath("$.paths['/api/common/codes/{groupCd}']").exists());
    }
}
