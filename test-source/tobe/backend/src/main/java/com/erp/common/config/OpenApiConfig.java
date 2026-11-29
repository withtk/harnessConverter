package com.erp.common.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;

/** Swagger UI: /swagger-ui.html · 스펙: /v3/api-docs */
@Configuration
public class OpenApiConfig {

    @Bean
    public OpenAPI erpOpenApi() {
        return new OpenAPI().info(new Info()
                .title("ERP PM API")
                .description("설비보전(PM) — AS-IS JSP(*.do) 에서 이관한 REST API")
                .version("v1"));
    }
}
