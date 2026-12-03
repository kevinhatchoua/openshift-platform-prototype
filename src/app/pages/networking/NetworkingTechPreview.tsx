import { Alert, Content, Flex, Label } from "@patternfly/react-core";

/** PatternFly compact label for tech-preview surfaces (nav, page title, alert title). */
export function NetworkingTechPreviewLabel() {
  return (
    <Label color="orange" isCompact className="ocs-networking-tech-preview-label">
      Tech preview
    </Label>
  );
}

/** Tech preview notice under the page title and description. */
export function NetworkingTopologyTechPreviewAlert({
  snapshotExplorer = false,
}: {
  /** 5.2 cnv-1 explorer: clarify where Create results land. */
  snapshotExplorer?: boolean;
}) {
  return (
    <Alert
      variant="info"
      title={
        <Flex gap={{ default: "gapSm" }} alignItems={{ default: "alignItemsCenter" }} flexWrap={{ default: "wrap" }}>
          <span>Network configuration</span>
          <NetworkingTechPreviewLabel />
        </Flex>
      }
      className="ocs-networking-tech-preview-alert"
    >
      <Content component="p">
        This view is a tech preview feature. Behavior, APIs, and support may change in future releases. Not recommended
        for production-critical workflows.
      </Content>
      {snapshotExplorer ? (
        <Content component="p">
          The default ladder reflects the cnv-1 capture. UserDefinedNetworks and ClusterUserDefinedNetworks you create in
          this session also get a logical column (illustrative OVN objects) and appear on the Networks tab with a This
          session label.
        </Content>
      ) : null}
    </Alert>
  );
}