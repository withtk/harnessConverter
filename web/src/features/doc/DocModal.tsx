import { KIND_LABEL } from '@/api/types';
import { ActionIcon, Group, Modal, Text, Tooltip } from '@mantine/core';
import { IconArrowLeft } from '@/components/icons';
import { ProfilePage } from '../profile/ProfileModal';
import { JobFilePage } from './JobFilePage';
import { RoundPage } from '../learn/RoundPage';
import { useDocStore, type DocPage } from './docStore';
import { useProfileStore } from '../profile/profileStore';
import { DocView } from './DocView';

const ROOT_LABEL = { tobe: 'TO-BE', analysis: '콘솔 분석 폴더 (AS-IS별)', profile: '콘솔 프로필 폴더', profiles: '콘솔 .profiles (읽기 전용)', asis: 'AS-IS (읽기 전용)', file: '규칙 파일' } as const;

function pageTitle(p: DocPage) {
  if (p.type === 'profile') { const i = useProfileStore.getState().info; return `${i?.kind ? `${KIND_LABEL[i.kind]} ` : ''}프로필 · ${i?.name ?? ''}`; }
  if (p.type === 'round') return `분석 기록 ${p.id.toUpperCase()}`;
  if (p.type === 'jobfile') return p.rel.split('/').pop() ?? p.rel;
  return p.ref.title ?? p.ref.path.split('/').pop() ?? p.ref.path;
}

/** 공통 문서 팝업 — 화면 어디서 열든 하나. 안에서 다른 문서를 열면 내용이 바뀌고 "← 뒤로" */
export function DocModal() {
  const stack = useDocStore(s => s.stack);
  const back = useDocStore(s => s.back);
  const close = useDocStore(s => s.close);
  const page = stack.at(-1);

  return (
    <Modal
      opened={!!page}
      onClose={close}
      size={page?.type === 'profile' ? 1200 : 980}
      styles={{ content: { height: '80vh', display: 'flex', flexDirection: 'column' }, body: { flex: 1, minHeight: 0, overflow: 'auto' } }}
      title={
        page && (
          <Group gap="xs" wrap="nowrap">
            {stack.length > 1 && (
              <Tooltip label={`뒤로: ${pageTitle(stack[stack.length - 2])}`}>
                <ActionIcon variant="default" onClick={back} aria-label="뒤로"><IconArrowLeft size={16} /></ActionIcon>
              </Tooltip>
            )}
            <Text fw={600} truncate="end">{pageTitle(page)}</Text>
            {page.type === 'doc' && <Text size="xs" c="dimmed">{ROOT_LABEL[page.ref.root]}</Text>}
          </Group>
        )
      }
    >
      {page?.type === 'doc' && <DocView key={`${page.ref.root}:${page.ref.path}`} docRef={page.ref} />}
      {page?.type === 'profile' && <ProfilePage />}
      {page?.type === 'round' && <RoundPage key={page.id} id={page.id} />}
      {page?.type === 'jobfile' && <JobFilePage key={`${page.jobId}:${page.rel}`} jobId={page.jobId} rel={page.rel} />}
    </Modal>
  );
}
