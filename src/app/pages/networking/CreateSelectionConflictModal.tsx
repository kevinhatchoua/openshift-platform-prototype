import { Button, Content, Modal, ModalBody, ModalFooter, ModalHeader } from "@patternfly/react-core";

type CreateSelectionConflictModalProps = {
  isOpen: boolean;
  onKeepEditing: () => void;
  onCloseForm: () => void;
};

/** HPUX-2442: selecting another resource must not silently discard an open create form. */
export function CreateSelectionConflictModal({
  isOpen,
  onKeepEditing,
  onCloseForm,
}: CreateSelectionConflictModalProps) {
  return (
    <Modal
      variant="small"
      isOpen={isOpen}
      onClose={onKeepEditing}
      aria-labelledby="create-selection-conflict-title"
    >
      <ModalHeader title="Close the create form?" labelId="create-selection-conflict-title" />
      <ModalBody>
        <Content component="p">
          A create form is open. The network path is read-only, so selecting another resource does not edit it.
          Viewing that resource closes the form you have open.
        </Content>
      </ModalBody>
      <ModalFooter>
        <Button variant="link" onClick={onKeepEditing}>
          Keep editing
        </Button>
        <Button variant="primary" onClick={onCloseForm}>
          Close form and view resource
        </Button>
      </ModalFooter>
    </Modal>
  );
}
