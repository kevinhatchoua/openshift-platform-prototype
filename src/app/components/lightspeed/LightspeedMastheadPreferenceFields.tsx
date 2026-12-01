import { Content, FormGroup, Switch } from "@patternfly/react-core";
import { useLightspeedMastheadPreferences } from "../../contexts/LightspeedMastheadPreferences";

/** User Preferences → General: per-user masthead prompt visibility. */
export function LightspeedMastheadUserPreference() {
  const { userMastheadPrompt, clusterMastheadPrompt, setUserMastheadPrompt } =
    useLightspeedMastheadPreferences();

  return (
    <FormGroup label="OpenShift Lightspeed" fieldId="user-pref-lightspeed-masthead">
      <Switch
        id="user-pref-lightspeed-masthead"
        aria-label="Show OpenShift Lightspeed prompt in masthead"
        isChecked={userMastheadPrompt}
        isDisabled={!clusterMastheadPrompt}
        onChange={(_event, checked) => setUserMastheadPrompt(checked)}
        label="Show Lightspeed prompt in masthead"
      />
      <Content component="small" className="pf-v6-u-mt-sm">
        {clusterMastheadPrompt
          ? "When off, use the robot icon in the toolbar to open OpenShift Lightspeed chat."
          : "Your cluster administrator disabled the masthead prompt for all users."}
      </Content>
    </FormGroup>
  );
}