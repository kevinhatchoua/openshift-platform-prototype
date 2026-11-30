import { TopologyLightSpeedAction } from "./topology/TopologyLightSpeedAction";
import { topologyLightspeedContext } from "./topology/topologyLightspeed";
import type { NetworkCreateResource } from "./networkingCreateModals";

const CREATE_LIGHTSPEED_SCENARIO: Record<NetworkCreateResource, string> = {
  "node-network-configuration": "nnc",
  "network-attachment-definition": "nad",
  "user-defined-network": "udn",
  "cluster-user-defined-network": "cudn",
  "node-network-configuration-policy": "nncp",
};

export function CreateLightSpeedAssist({ resource }: { resource: NetworkCreateResource }) {
  return (
    <div className="ocs-net-topo-create-panel__lightspeed">
      <TopologyLightSpeedAction
        contextKey={topologyLightspeedContext("create", CREATE_LIGHTSPEED_SCENARIO[resource])}
        intent="create"
        variant="link"
        isInline
      >
        Draft with LightSpeed
      </TopologyLightSpeedAction>
    </div>
  );
}