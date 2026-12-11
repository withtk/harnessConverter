import { useCallback, useEffect, useState } from 'react';
import { harnessApi } from '@/api/endpoints';
import type { FileEntry } from '@/api/types';
import { toastError } from '@/lib/notify';
import { useJobStore } from '../job';

/** 분석 결과 폴더(콘솔 .profiles/<AS-IS 폴더 이름>/)의 파일 목록 — 탭을 열 때, 작업이 끝날 때, 새로고침할 때 다시 읽는다 */
export function useOutputTree(active: boolean) {
  const jobId = useJobStore(s => s.job?.id);
  const treeVersion = useJobStore(s => s.treeVersion);
  const [files, setFiles] = useState<FileEntry[]>([]);

  const reload = useCallback(() => {
    if (!jobId) return;
    harnessApi.tree(jobId).then(r => setFiles(r.files)).catch(toastError);
  }, [jobId]);

  useEffect(() => {
    if (active) reload();
  }, [active, reload, treeVersion]);

  return { files, reload };
}
