package com.erp.common.code;

import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class CodeService {

    private final CodeMapper codeMapper;

    public List<CodeDto> getCodes(String groupCd) {
        return codeMapper.selectCodes(groupCd);
    }
}
