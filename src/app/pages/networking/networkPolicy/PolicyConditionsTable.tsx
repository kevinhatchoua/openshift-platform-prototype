import { Content } from "@patternfly/react-core";
import { Tbody, Td, Th, Thead, Tr } from "@patternfly/react-table";
import { OcsPrototypeListTable } from "../../../components/dataView/OcsPrototypeListTable";
import type { PolicyConditionsTableProps } from "./types";

export function PolicyConditionsTable({
  conditions,
  ariaLabel = "Policy conditions",
  emptyMessage = "No status conditions yet.",
}: PolicyConditionsTableProps) {
  if (conditions.length === 0) {
    return <Content component="p">{emptyMessage}</Content>;
  }

  return (
    <OcsPrototypeListTable ariaLabel={ariaLabel}>
      <Thead>
        <Tr>
          <Th>Type</Th>
          <Th>Status</Th>
          <Th>Reason</Th>
          <Th>Message</Th>
        </Tr>
      </Thead>
      <Tbody>
        {conditions.map((condition) => (
          <Tr key={condition.type}>
            <Td dataLabel="Type">{condition.type}</Td>
            <Td dataLabel="Status">{condition.status}</Td>
            <Td dataLabel="Reason">{condition.reason}</Td>
            <Td dataLabel="Message">{condition.message}</Td>
          </Tr>
        ))}
      </Tbody>
    </OcsPrototypeListTable>
  );
}