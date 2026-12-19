import { gpRequestSchema, type GpRequest } from "./annual-handoff";

export interface ViewPolicy {
  builderOnly: boolean;
  adaptiveGp: boolean;
  rerun?: GpRequest;
}

export function viewPolicy(parts: readonly { type: string; data?: unknown }[]): ViewPolicy {
  const data = parts.find((p) => p.type === "data-view-policy")?.data as
    | Partial<ViewPolicy>
    | undefined;
  const parsed = gpRequestSchema.safeParse(data?.rerun);
  return {
    builderOnly: data?.builderOnly === true,
    adaptiveGp: data?.adaptiveGp === true,
    ...(parsed.success ? { rerun: parsed.data } : {}),
  };
}
