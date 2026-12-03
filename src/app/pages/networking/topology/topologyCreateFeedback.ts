import type { ToastInput } from "../../../contexts/ToastContext";

/** Shown when create succeeds on the 5.2 snapshot explorer (not the live graph). */
export const CNV1_SNAPSHOT_CREATE_NOTE =
  "The cnv-1 capture is unchanged. A new logical column with illustrative OVN objects was added for this resource.";

type CreatedResourceToast = {
  variant?: ToastInput["variant"];
  title: string;
  listPageName: string;
  href: string;
  snapshotView: boolean;
};

export function topologyResourceCreatedToast(input: CreatedResourceToast): ToastInput {
  return {
    variant: input.variant ?? "success",
    title: input.title,
    href: input.href,
    children: input.snapshotView
      ? `${CNV1_SNAPSHOT_CREATE_NOTE} Open it in ${input.listPageName}.`
      : undefined,
  };
}