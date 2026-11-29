import { Stack } from '@mantine/core';
import { TextAreaField } from '@/components';
import { SidebarSection } from './SidebarSection';
import { useConfigField } from '../config/configStore';

const REFERENCE_PLACEHOLDER = `예) 역할: 경로 (줄마다)
Controller: backend/src/main/java/com/acme/sal/SalController.java
Mapper XML: backend/src/main/resources/mapper/sal/SalMapper.xml
화면 model: frontend/src/pages/sal-list/model/useSalList.ts`;

const SCREEN_PLACEHOLDER = `예) AS-IS JSP → 퍼블리싱 화면 (줄마다)
web/view/sal/salList.jsp → frontend/src/pages/sal-list/ui/SalListPage.tsx
web/view/sal/salDetail.jsp = frontend/src/pages/sal-detail/ui/SalDetailPage.tsx`;

/** 사이드바(코드 작성 모드) "기준 구현·화면 매핑" → {{reference}} {{screen}} */
export function CodeInputsSection({ no }: { no: number }) {
  return (
    <SidebarSection value="code" no={no} title="기준 구현·화면 매핑">
      <Stack gap="xs">
        <TextAreaField label="기준 구현" help="reference" rows={4} placeholder={REFERENCE_PLACEHOLDER} {...useConfigField('reference')} />
        <TextAreaField label="JSP → 퍼블리싱 화면 매핑" help="screenMap" rows={4} placeholder={SCREEN_PLACEHOLDER} {...useConfigField('screenMap')} />
      </Stack>
    </SidebarSection>
  );
}
