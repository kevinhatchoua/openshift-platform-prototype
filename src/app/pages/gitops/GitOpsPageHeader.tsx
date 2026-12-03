import { type ReactNode } from "react";
import PageTitleBar from "../../components/PageTitleBar";
import GitOpsInstancePicker, { useGitOpsInstance } from "./GitOpsInstancePicker";

type GitOpsPageHeaderProps = {
  title: string;
  path: string;
  actions?: ReactNode;
  showInstancePicker?: boolean;
};

export default function GitOpsPageHeader({
  title,
  path,
  actions,
  showInstancePicker = true,
}: GitOpsPageHeaderProps) {
  const { instance, setInstance } = useGitOpsInstance();
  return (
    <PageTitleBar
      title={title}
      favoriteName={title}
      favoritePath={path}
      actions={
        <>
          {showInstancePicker ? (
            <GitOpsInstancePicker instance={instance} setInstance={setInstance} />
          ) : null}
          {actions}
        </>
      }
    />
  );
}

export { useGitOpsInstance };
