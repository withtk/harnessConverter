export interface DiffRow {
  op: '=' | '+' | '-';
  text: string;
}

/** 줄 단위 LCS 비교. 앞뒤 같은 줄은 먼저 잘라 내 프로필(수백 줄) 정도는 바로 끝난다 */
export function diffLines(a: string, b: string): DiffRow[] {
  const A = a.split('\n'), B = b.split('\n');
  let s = 0;
  while (s < A.length && s < B.length && A[s] === B[s]) s++;
  let ea = A.length, eb = B.length;
  while (ea > s && eb > s && A[ea - 1] === B[eb - 1]) { ea--; eb--; }
  const head = A.slice(0, s).map(text => ({ op: '=' as const, text }));
  const tail = A.slice(ea).map(text => ({ op: '=' as const, text }));
  const x = A.slice(s, ea), y = B.slice(s, eb);
  // 너무 크면 통째로 삭제/추가로 보여 준다
  if (x.length * y.length > 4_000_000) return [...head, ...x.map(text => ({ op: '-' as const, text })), ...y.map(text => ({ op: '+' as const, text })), ...tail];
  const n = x.length, m = y.length;
  const L = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = x[i] === y[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const mid: DiffRow[] = [];
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (x[i] === y[j]) { mid.push({ op: '=', text: x[i] }); i++; j++; }
    else if (L[i + 1][j] >= L[i][j + 1]) mid.push({ op: '-', text: x[i++] });
    else mid.push({ op: '+', text: y[j++] });
  }
  while (i < n) mid.push({ op: '-', text: x[i++] });
  while (j < m) mid.push({ op: '+', text: y[j++] });
  return [...head, ...mid, ...tail];
}
