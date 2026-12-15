import type React from "react";
import type { z } from "zod";

/** One showcase clip: a composition id, its component, props schema and length. */
export type ShowcaseEntry = {
  id: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  component: React.FC<any>;
  schema: z.ZodTypeAny;
  durationInFrames: number;
};
