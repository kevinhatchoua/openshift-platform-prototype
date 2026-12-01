import { Content, Label } from "@patternfly/react-core";
import { Tbody, Td, Th, Thead, Tr } from "@patternfly/react-table";
import { OcsPrototypeListTable } from "../../../components/dataView/OcsPrototypeListTable";
import type { PolicyRulesTableProps } from "./types";

const DEFAULT_HINT =
  "Ingress and egress use the same table. An empty peer list on an ingress policy denies traffic that no later rule allows.";

export function PolicyRulesTable({
  rules,
  ruleHint = DEFAULT_HINT,
  ariaLabel = "Policy rules",
}: PolicyRulesTableProps) {
  return (
    <>
      {ruleHint ? (
        <Content component="p" className="pf-v6-u-mb-md pf-v6-u-color-200">
          {ruleHint}
        </Content>
      ) : null}
      <OcsPrototypeListTable ariaLabel={ariaLabel}>
        <Thead>
          <Tr>
            <Th>Direction</Th>
            <Th>Peer</Th>
            <Th>Ports</Th>
            <Th>Effect</Th>
          </Tr>
        </Thead>
        <Tbody>
          {rules.map((rule) => (
            <Tr key={`${rule.direction}-${rule.peer}-${rule.ports}`}>
              <Td dataLabel="Direction">{rule.direction}</Td>
              <Td dataLabel="Peer">{rule.peer}</Td>
              <Td dataLabel="Ports">{rule.ports}</Td>
              <Td dataLabel="Effect">
                <Label color={rule.effect === "Allow" ? "green" : "red"} isCompact>
                  {rule.effect}
                </Label>
              </Td>
            </Tr>
          ))}
        </Tbody>
      </OcsPrototypeListTable>
    </>
  );
}