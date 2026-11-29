import { Text } from '@mantine/core';
import type { CheckResult } from '@/api/types';

/** 점검 결과 한 줄: ✔ 성공 / ✗ 실패 / – 해당 없음 */
export function CheckResultLine({ label, result, detail }: { label: string; result: Pick<CheckResult, 'ok'>; detail: string }) {
  const { ok } = result;
  return (
    <Text size="sm" py={3} c={ok === null ? 'dimmed' : ok ? 'green' : 'red'}>
      {ok === null ? '–' : ok ? '✔' : '✗'} <b>{label}</b> {detail}
    </Text>
  );
}
