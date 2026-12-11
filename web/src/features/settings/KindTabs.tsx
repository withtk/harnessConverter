import { useState } from 'react';
import { SegmentedControl } from '@mantine/core';
import { KIND_LABEL, KIND_TECH, type AsisKind } from '@/api/types';
import { useConfigStore } from '../config/configStore';
import type { KindPrompts } from '../config/defaultPrompt';

/** 설정의 종류 탭: 전공정(Vert.x) · 후공정(JSP). 처음엔 지금 연 프로젝트의 종류 */
export function useKindTab() {
  const current = useConfigStore(s => s.cfg.kind);
  const [kind, setKind] = useState<AsisKind>(current || 'pre');
  const values = useConfigStore(s => s.cfg.prompts[kind]);
  const update = useConfigStore(s => s.update);
  /** 이 종류의 칸 하나를 바꾸는 onChange */
  const field = (k: keyof KindPrompts) => ({
    value: values[k],
    onChange: (v: string) => {
      const all = useConfigStore.getState().cfg.prompts;
      update({ prompts: { ...all, [kind]: { ...all[kind], [k]: v } } });
    },
  });
  const tabs = (
    <SegmentedControl
      value={kind}
      onChange={v => setKind(v as AsisKind)}
      data={(['pre', 'post'] as const).map(k => ({ value: k, label: `${KIND_LABEL[k]} · ${KIND_TECH[k]}${k === current ? ' (지금 프로젝트)' : ''}` }))}
    />
  );
  return { kind, tabs, field };
}
