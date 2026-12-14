// 화면에서 쓰는 아이콘만 모아 둔 SVG 컴포넌트.
// 경로 데이터 출처: Tabler Icons v3.53.0 (https://tabler.io/icons)
// MIT License — Copyright (c) 2020-2026 Paweł Kuna
// 새 아이콘이 필요하면 https://tabler.io/icons 에서 SVG 경로를 복사해 ICONS에 추가한다.
import { forwardRef, type ReactNode, type SVGProps } from 'react';

export interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'stroke' | 'ref'> {
  size?: number | string;
  stroke?: number | string;
  title?: string;
}

type IconNode = [tag: 'path' | 'circle' | 'rect' | 'line' | 'polyline' | 'polygon', attrs: Record<string, string>][];

function createIcon(name: string, node: IconNode) {
  const Icon = forwardRef<SVGSVGElement, IconProps>(
    ({ size = 24, stroke = 2, color = 'currentColor', title, className, children, ...rest }, ref) => (
      <svg
        ref={ref}
        xmlns="http://www.w3.org/2000/svg"
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke={color}
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={['icon', `icon-${name}`, className].filter(Boolean).join(' ')}
        {...rest}
      >
        {title && <title>{title}</title>}
        {node.map(([Tag, attrs], i) => <Tag key={i} {...attrs} />)}
        {children as ReactNode}
      </svg>
    ),
  );
  Icon.displayName = name;
  return Icon;
}

export const IconAlertTriangle = createIcon('alert-triangle', [['path', { d: "M12 9v4" }], ['path', { d: "M10.363 3.591l-8.106 13.534a1.914 1.914 0 0 0 1.636 2.871h16.214a1.914 1.914 0 0 0 1.636 -2.87l-8.106 -13.536a1.914 1.914 0 0 0 -3.274 0" }], ['path', { d: "M12 16h.01" }]]);
export const IconArrowLeft = createIcon('arrow-left', [['path', { d: "M5 12l14 0" }], ['path', { d: "M5 12l6 6" }], ['path', { d: "M5 12l6 -6" }]]);
export const IconArrowUp = createIcon('arrow-up', [['path', { d: "M12 5l0 14" }], ['path', { d: "M18 11l-6 -6" }], ['path', { d: "M6 11l6 -6" }]]);
export const IconBook = createIcon('book', [['path', { d: "M3 19a9 9 0 0 1 9 0a9 9 0 0 1 9 0" }], ['path', { d: "M3 6a9 9 0 0 1 9 0a9 9 0 0 1 9 0" }], ['path', { d: "M3 6l0 13" }], ['path', { d: "M12 6l0 13" }], ['path', { d: "M21 6l0 13" }]]);
export const IconCheck =createIcon('check', [['path', { d: "M5 12l5 5l10 -10" }]]);
export const IconCopy = createIcon('copy', [['path', { d: "M7 9.667a2.667 2.667 0 0 1 2.667 -2.667h8.666a2.667 2.667 0 0 1 2.667 2.667v8.666a2.667 2.667 0 0 1 -2.667 2.667h-8.666a2.667 2.667 0 0 1 -2.667 -2.667l0 -8.666" }], ['path', { d: "M4.012 16.737a2.005 2.005 0 0 1 -1.012 -1.737v-10c0 -1.1 .9 -2 2 -2h10c.75 0 1.158 .385 1.5 1" }]]);
export const IconDots = createIcon('dots', [['path', { d: 'M5 12m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0' }], ['path', { d: 'M12 12m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0' }], ['path', { d: 'M19 12m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0' }]]);
export const IconSearch = createIcon('search', [['path', { d: 'M3 10a7 7 0 1 0 14 0a7 7 0 1 0 -14 0' }], ['path', { d: 'M21 21l-6 -6' }]]);
export const IconFile = createIcon('file', [['path', { d: "M14 3v4a1 1 0 0 0 1 1h4" }], ['path', { d: "M17 21h-10a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2h7l5 5v11a2 2 0 0 1 -2 2" }]]);
export const IconFileSearch = createIcon('file-search', [['path', { d: "M14 3v4a1 1 0 0 0 1 1h4" }], ['path', { d: "M12 21h-5a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2h7l5 5v4.5" }], ['path', { d: "M14 17.5a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0" }], ['path', { d: "M18.5 19.5l2.5 2.5" }]]);
export const IconFileUpload = createIcon('file-upload', [['path', { d: "M14 3v4a1 1 0 0 0 1 1h4" }], ['path', { d: "M17 21h-10a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2h7l5 5v11a2 2 0 0 1 -2 2" }], ['path', { d: "M12 11v6" }], ['path', { d: "M9.5 13.5l2.5 -2.5l2.5 2.5" }]]);
export const IconChevronRight = createIcon('chevron-right', [['path', { d: "M9 6l6 6l-6 6" }]]);
export const IconChevronDown = createIcon('chevron-down', [['path', { d: "M6 9l6 6l6 -6" }]]);
export const IconPlayerPlay = createIcon('player-play', [['path', { d: "M7 4v16l13 -8z" }]]);
export const IconFolder = createIcon('folder', [['path', { d: "M5 4h4l3 3h7a2 2 0 0 1 2 2v8a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-11a2 2 0 0 1 2 -2" }]]);
export const IconFolderUp = createIcon('folder-up', [['path', { d: "M12 19h-7a2 2 0 0 1 -2 -2v-11a2 2 0 0 1 2 -2h4l3 3h7a2 2 0 0 1 2 2v3.5" }], ['path', { d: "M19 22v-6" }], ['path', { d: "M22 19l-3 -3l-3 3" }]]);
export const IconHelpCircle = createIcon('help-circle', [['path', { d: "M3 12a9 9 0 1 0 18 0a9 9 0 0 0 -18 0" }], ['path', { d: "M12 16v.01" }], ['path', { d: "M12 13a2 2 0 0 0 .914 -3.782a1.98 1.98 0 0 0 -2.414 .483" }]]);
export const IconLayoutSidebarLeftCollapse = createIcon('layout-sidebar-left-collapse', [['path', { d: "M4 6a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2z" }], ['path', { d: "M9 4v16" }], ['path', { d: "M15 10l-2 2l2 2" }]]);
export const IconLayoutSidebarLeftExpand = createIcon('layout-sidebar-left-expand', [['path', { d: "M4 6a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2z" }], ['path', { d: "M9 4v16" }], ['path', { d: "M14 10l2 2l-2 2" }]]);
export const IconMessageCircle = createIcon('message-circle', [['path', { d: "M3 20l1.3 -3.9c-2.324 -3.437 -1.426 -7.872 2.1 -10.374c3.526 -2.501 8.59 -2.296 11.845 .48c3.255 2.777 3.695 7.266 1.029 10.501c-2.666 3.235 -7.615 4.215 -11.574 2.293l-4.7 1" }]]);
export const IconMoon = createIcon('moon', [['path', { d: "M12 3c.132 0 .263 0 .393 0a7.5 7.5 0 0 0 7.92 12.446a9 9 0 1 1 -8.313 -12.454l0 .008" }]]);
export const IconRefresh = createIcon('refresh', [['path', { d: "M20 11a8.1 8.1 0 0 0 -15.5 -2m-.5 -4v4h4" }], ['path', { d: "M4 13a8.1 8.1 0 0 0 15.5 2m.5 4v-4h-4" }]]);
export const IconScan = createIcon('scan', [['path', { d: "M5 12h14" }], ['path', { d: "M3 7v-2a2 2 0 0 1 2 -2h2" }], ['path', { d: "M3 17v2a2 2 0 0 0 2 2h2" }], ['path', { d: "M17 3h2a2 2 0 0 1 2 2v2" }], ['path', { d: "M17 21h2a2 2 0 0 0 2 -2v-2" }]]);
export const IconSettings = createIcon('settings', [['path', { d: "M10.325 4.317c.426 -1.756 2.924 -1.756 3.35 0a1.724 1.724 0 0 0 2.573 1.066c1.543 -.94 3.31 .826 2.37 2.37a1.724 1.724 0 0 0 1.065 2.572c1.756 .426 1.756 2.924 0 3.35a1.724 1.724 0 0 0 -1.066 2.573c.94 1.543 -.826 3.31 -2.37 2.37a1.724 1.724 0 0 0 -2.572 1.065c-.426 1.756 -2.924 1.756 -3.35 0a1.724 1.724 0 0 0 -2.573 -1.066c-1.543 .94 -3.31 -.826 -2.37 -2.37a1.724 1.724 0 0 0 -1.065 -2.572c-1.756 -.426 -1.756 -2.924 0 -3.35a1.724 1.724 0 0 0 1.066 -2.573c-.94 -1.543 .826 -3.31 2.37 -2.37c1 .608 2.296 .07 2.572 -1.065" }], ['path', { d: "M9 12a3 3 0 1 0 6 0a3 3 0 0 0 -6 0" }]]);
export const IconSend = createIcon('send', [['path', { d: "M10 14l11 -11" }], ['path', { d: "M21 3l-6.5 18a.55 .55 0 0 1 -1 0l-3.5 -7l-7 -3.5a.55 .55 0 0 1 0 -1l18 -6.5" }]]);
export const IconSun = createIcon('sun', [['path', { d: "M8 12a4 4 0 1 0 8 0a4 4 0 1 0 -8 0" }], ['path', { d: "M3 12h1m8 -9v1m8 8h1m-9 8v1m-6.4 -15.4l.7 .7m12.1 -.7l-.7 .7m0 11.4l.7 .7m-12.1 -.7l-.7 .7" }]]);
export const IconUpload = createIcon('upload', [['path', { d: "M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2 -2v-2" }], ['path', { d: "M7 9l5 -5l5 5" }], ['path', { d: "M12 4l0 12" }]]);
export const IconX = createIcon('x', [['path', { d: "M18 6l-12 12" }], ['path', { d: "M6 6l12 12" }]]);
