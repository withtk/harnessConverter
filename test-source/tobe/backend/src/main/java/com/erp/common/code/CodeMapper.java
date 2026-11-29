package com.erp.common.code;

import java.util.List;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

/** SQL: resources/mapper/common/CodeMapper.xml */
@Mapper
public interface CodeMapper {

    List<CodeDto> selectCodes(@Param("groupCd") String groupCd);
}
