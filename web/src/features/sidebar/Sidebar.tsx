import { useState } from 'react';
import { Accordion, Button, Stack } from '@mantine/core';
import { IconSettings } from '@/components/icons';
import { KeyValueList, PathField, TextAreaField, TextField } from '@/components';
import { storage } from '@/lib/storage';
import { useUiStore } from '@/app/uiStore';
import { CodeInputsSection } from './CodeInputsSection';
import { SidebarSection } from './SidebarSection';
import { runOptions, useConfigField, useConfigStore } from '../config/configStore';
import { findPreset } from '../config/presets';
import { llmSummary, useClaudeLlmStore } from '../llm/llmStore';
import { LearnStatusSection } from '../learn/LearnStatusSection';
import { ProfileSection } from '../profile/ProfileSection';
import { useScanStore } from '../scan/scanStore';

const CONTEXT_PLACEHOLDER = `예)
- 레거시: Spring MVC 3.2 + iBatis 2, JSP + JSTL, Tiles 레이아웃
- 공통 레이아웃: /WEB-INF/layout/*.jsp (이관 대상 아님)
- 로그인 정보: session 'loginUser' (UserVO)
- TO-BE 공통 모듈은 backend/common, frontend/src/common 에 이미 있음
- 업무 도메인: 쇼핑몰 주문·회원·게시판`;

const RULES_PLACEHOLDER = `예)
- 응답은 ApiResponse<T>로 감싼다
- 패키지: com.example.shop.<도메인>
- 날짜는 ISO-8601 문자열`;

function PathSection() {
  const scan = useScanStore(s => s.scan);
  const scanning = useScanStore(s => s.scanning);
  const asis = useConfigStore(s => s.cfg.asis);
  return (
    <SidebarSection value="path" no={1} title="경로" summary={asis.split(/[\\/]/).filter(Boolean).pop() || '미지정'}>
      <Stack gap="xs">
        <PathField label="AS-IS 프로젝트 루트 (읽기 전용)" help="asis" placeholder="/work/legacy-shop" {...useConfigField('asis')} />
        <TextField mono label="스캔 대상 폴더 (선택)" help="scanDirs" placeholder="apx3 — 비우면 AS-IS 전체" {...useConfigField('scanDirs')} />
        <Button fullWidth mt={2} mb={6} loading={scanning} onClick={() => scan()}>AS-IS 스캔</Button>
        <PathField label="TO-BE 출력 루트 (생성 위치)" help="tobe" placeholder="/work/new-shop" {...useConfigField('tobe')} />
      </Stack>
    </SidebarSection>
  );
}

function ContextSection() {
  return (
    <SidebarSection value="context" no={3} title="컨텍스트">
      <Stack gap="xs">
        <TextAreaField label="기본 컨텍스트 프롬프트" help="context" rows={8} placeholder={CONTEXT_PLACEHOLDER} {...useConfigField('context')} />
        <TextAreaField label="공통 규칙" help="rules" rows={4} placeholder={RULES_PLACEHOLDER} {...useConfigField('rules')} />
      </Stack>
    </SidebarSection>
  );
}

function EnvSummary({ no }: { no: number }) {
  const cfg = useConfigStore(s => s.cfg);
  const llm = useClaudeLlmStore(s => s.info);
  const openSettings = useUiStore(s => s.openSettings);
  const { concurrency, timeoutMin } = runOptions(cfg);
  return (
    <SidebarSection value="env" no={no} title="실행 환경" help="summary" summary={findPreset(cfg.preset)?.name ?? '직접 입력'}>
      <KeyValueList
        items={[
          ['하네스', findPreset(cfg.preset)?.name ?? '직접 입력'],
          ['이관 단위', cfg.exts || '.jsp', '목록에 올리는 화면 파일. 분석은 AS-IS 전체'],
          ['LLM', llmSummary(llm), 'Claude Code 설정에서 읽음'],
          ['실행', `동시 ${concurrency}개 · 파일당 ${timeoutMin ? timeoutMin + '분' : '무제한'}`],
          ['검증 BE', cfg.verify || '없음'],
          ['검증 FE', cfg.feVerify || '없음'],
        ]}
      />
      <Button fullWidth mt="xs" variant="default" leftSection={<IconSettings size={16} />} onClick={() => openSettings()}>
        설정 열기
      </Button>
    </SidebarSection>
  );
}

/** 모드마다 사이드바가 다르다 — 학습: 학습 현황 / 코드 작성: 기준 구현·화면 매핑, 실행 환경 */
const ALL_SECTIONS = ['path', 'profile', 'context', 'learn', 'code', 'env'];
const loadOpen = () => {
  const v = storage.get<unknown>('sidebarOpen', ALL_SECTIONS);
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : ALL_SECTIONS;
};

/** 번호 섹션마다 아코디언 — 여러 개를 동시에 펼칠 수 있고, 펼친 상태는 이 브라우저에 저장 */
export function Sidebar() {
  const mode = useUiStore(s => s.mode);
  const [open, setOpen] = useState(loadOpen);
  const change = (v: string[]) => { setOpen(v); storage.set('sidebarOpen', v); };
  return (
    <Accordion multiple value={open} onChange={change} chevronPosition="right" transitionDuration={150}>
      <PathSection />
      <ProfileSection />
      <ContextSection />
      {mode === 'learn' ? (
        <LearnStatusSection no={4} />
      ) : (
        <>
          <CodeInputsSection no={4} />
          <EnvSummary no={5} />
        </>
      )}
    </Accordion>
  );
}
