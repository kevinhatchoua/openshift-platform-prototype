import { Tbody, Td, Th, Thead, Tr } from "@patternfly/react-table";
import { OcsPrototypeListTable } from "../../components/dataView/OcsPrototypeListTable";
import { usePrototypeListItems } from "../../lib/prototypeListStore";
import { VirtListEmptyPanel, VirtResourceTableShell } from "./virtualizationShared";

export default function MigrationPoliciesPage() {
  const created = usePrototypeListItems("migrationpolicies");

  return (
    <VirtResourceTableShell
      title="MigrationPolicies"
      path="/virtualization/migrationpolicies"
      createLabel="Create MigrationPolicy"
    >
      {created.length === 0 ? (
        <VirtListEmptyPanel resource="MigrationPolicy" createLabel="Create MigrationPolicy" />
      ) : (
        <OcsPrototypeListTable ariaLabel="Migration policies">
          <Thead>
            <Tr>
              <Th>Name</Th>
              <Th>Namespace</Th>
            </Tr>
          </Thead>
          <Tbody>
            {created.map((policy) => (
              <Tr key={policy.key}>
                <Td dataLabel="Name">{policy.name}</Td>
                <Td dataLabel="Namespace">{policy.namespace || "cluster"}</Td>
              </Tr>
            ))}
          </Tbody>
        </OcsPrototypeListTable>
      )}
    </VirtResourceTableShell>
  );
}
