import {
  Button,
  Content,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
} from "@patternfly/react-core";
import { Table, Tbody, Td, Th, Thead, Tr } from "@patternfly/react-table";
import { useNetworkPolicies } from "./networkPolicyCatalog";

const TITLE_ID = "migration-review-title";

type MigrationReviewModalProps = {
  isOpen: boolean;
  onClose: () => void;
};

type ReviewRow = {
  id: string;
  name: string;
  namespace: string;
  kind: string;
};

export function MigrationReviewModal({ isOpen, onClose }: MigrationReviewModalProps) {
  const policies = useNetworkPolicies().filter((policy) => policy.source === "NSX-T migration");
  const rows: ReviewRow[] = [];
  const seenNads = new Set<string>();

  policies.forEach((policy) => {
    policy.nads.forEach((nad) => {
      const id = `${nad.namespace}/${nad.name}`;
      if (seenNads.has(id)) return;
      seenNads.add(id);
      rows.push({
        id,
        name: nad.name,
        namespace: nad.namespace,
        kind: "NetworkAttachmentDefinition",
      });
    });
    rows.push({
      id: policy.id,
      name: policy.name,
      namespace: policy.namespace,
      kind: policy.kind,
    });
  });

  return (
    <Modal variant="large" isOpen={isOpen} onClose={onClose} aria-labelledby={TITLE_ID}>
      <ModalHeader title="Migration review" labelId={TITLE_ID} />
      <ModalBody>
        <Content component="p">
          The Migration Toolkit for Virtualization does not create these networks or policies. The Migration Advisor
          only recommends them. This is not a VMware copy and not a solution-architect wizard.
        </Content>
        <Content component="h3">What migration creates</Content>
        <Content component="p">None of the networks or network policies in this review.</Content>
        <Content component="h3">What you still create</Content>
        <Table aria-label="Networks and policies you still create" variant="compact">
          <Thead>
            <Tr>
              <Th>Name</Th>
              <Th>Namespace</Th>
              <Th>Kind</Th>
              <Th>Who creates it</Th>
            </Tr>
          </Thead>
          <Tbody>
            {rows.map((row) => (
              <Tr key={row.id}>
                <Td dataLabel="Name">{row.name}</Td>
                <Td dataLabel="Namespace">{row.namespace}</Td>
                <Td dataLabel="Kind">{row.kind}</Td>
                <Td dataLabel="Who creates it">You. The advisor recommends it.</Td>
              </Tr>
            ))}
          </Tbody>
        </Table>
      </ModalBody>
      <ModalFooter>
        <Button variant="primary" onClick={onClose}>
          Close
        </Button>
      </ModalFooter>
    </Modal>
  );
}
