import type { SVGProps } from "react";

type MarkProps = SVGProps<SVGSVGElement> & { size?: number | string };

export function IlustreMark({ size = 32, ...props }: MarkProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" focusable="false" {...props}>
      <path fill="#FF6A00" d="M13 3h14v10H13z" />
      <path fill="currentColor" d="M13 17h14v20H13z" />
    </svg>
  );
}

export function IlustreWordmark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 416 100" width="416" height="100" aria-hidden="true" focusable="false" {...props}>
      <path fill="#FF6A00" d="M0 0h24v23H0zM391 75h25v24h-25z" />
      <path fill="currentColor" fillRule="evenodd" d="M0 29h24v70H0zM35 0h24v99H35z
        M67 29h24v39c0 10 5 14 12 14 8 0 13-6 13-15V29h24v70h-23v-9c-6 7-14 10-23 10-17 0-27-10-27-29z
        M147 88l10-14c8 6 17 10 26 10 5 0 8-2 8-5 0-3-4-5-10-6l-9-2c-15-4-23-10-23-22 0-15 12-24 30-24 12 0 23 4 31 10l-9 15c-6-5-15-8-22-8-5 0-8 2-8 5 0 3 4 4 10 6l10 3c14 3 22 10 22 22 0 14-12 22-31 22-14 0-27-4-35-12z
        M221 9h24v20h19v17h-19v27c0 7 3 9 9 9 4 0 8-1 11-3v17c-6 3-12 4-19 4-17 0-25-8-25-24V46h-10V29h10z
        M274 29h23v11c5-8 13-14 26-14v23h-5c-13 0-20 7-20 21v29h-24z
        M347 26c23 0 38 17 38 38v7h-50c2 8 8 12 17 12 7 0 13-2 19-8l11 12c-8 9-18 13-32 13-23 0-39-15-39-37 0-21 15-37 36-37zm-13 29h29c-2-7-7-12-15-12-7 0-12 4-14 12z" />
    </svg>
  );
}
