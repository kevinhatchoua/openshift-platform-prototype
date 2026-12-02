import { Alert, Card, CardBody, Content, FormGroup, Switch, Title } from "@patternfly/react-core";
import { useLightspeedMastheadPreferences } from "../../contexts/LightspeedMastheadPreferences";

/** Form body for OpenShift Lightspeed cluster configuration (detail page). */
export function LightspeedConsoleClusterConfigBody() {
  const { clusterMastheadPrompt, setClusterMastheadPrompt } = useLightspeedMastheadPreferences();

  return (
    <form data-test="console-lightspeed-cluster-config">
      <Title headingLevel="h2" size="lg" className="pf-v6-u-mb-md">
        Console · OpenShift Lightspeed
      </Title>
      <Content component="p" className="pf-v6-u-mb-md">
        Cluster-scoped setting for the <strong>Console</strong> operator (
        <code>config.openshift.io/v1/Console</code>). Controls whether the centered masthead prompt
        appears for all users. Individual users can still hide the prompt in User Preferences when
        this is enabled.
      </Content>
      <FormGroup fieldId="cluster-console-lightspeed-masthead">
        <Switch
          id="cluster-console-lightspeed-masthead"
          aria-label="Enable OpenShift Lightspeed masthead prompt console-wide"
          isChecked={clusterMastheadPrompt}
          onChange={(_event, checked) => setClusterMastheadPrompt(checked)}
          label="Enable masthead prompt for all console users"
        />
      </FormGroup>
      {!clusterMastheadPrompt ? (
        <Alert
          variant="info"
          isInline
          title="Masthead prompt disabled cluster-wide"
          className="pf-v6-u-mt-md"
        >
          Users only see the robot launcher in the masthead toolbar. Chat and troubleshooting remain
          available from that entry point.
        </Alert>
      ) : null}
    </form>
  );
}

/** Administration → Cluster Settings → Configuration: Console operator Lightspeed chrome. */
export function LightspeedConsoleClusterConfig() {
  return (
    <Card className="pf-v6-u-mb-lg" data-test="console-lightspeed-cluster-config-card">
      <CardBody>
        <LightspeedConsoleClusterConfigBody />
      </CardBody>
    </Card>
  );
}