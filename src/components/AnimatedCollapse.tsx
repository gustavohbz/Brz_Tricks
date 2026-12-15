import type { ReactNode } from "react";

/** Keep children mounted so forms and selections survive opening and closing. */
export function AnimatedCollapse({
  open,
  id,
  children,
  labelledBy,
  spaced = false,
}: {
  open: boolean;
  id?: string;
  children: ReactNode;
  labelledBy?: string;
  spaced?: boolean;
}) {
  return (
    <div
      id={id}
      role={labelledBy ? "region" : undefined}
      aria-labelledby={labelledBy}
      aria-hidden={!open}
      inert={!open}
      data-open={open}
      className="animated-collapse"
    >
      <div className="animated-collapse-clip">
        <div className={spaced ? "pt-6" : undefined}>{children}</div>
      </div>
    </div>
  );
}