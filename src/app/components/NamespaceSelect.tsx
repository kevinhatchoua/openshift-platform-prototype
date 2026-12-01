import { useMemo, useState } from "react";
import {
  Button,
  FormGroup,
  FormHelperText,
  MenuToggle,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  Select,
  SelectList,
  SelectOption,
  TextInput,
} from "@patternfly/react-core";
import { CONSOLE_PROJECTS } from "../contexts/ConsoleProjectContext";
import { useToast } from "../contexts/ToastContext";
import { addPrototypeListItem, prototypeDetailPath, usePrototypeListItems } from "../lib/prototypeListStore";

/** Namespaces that exist in prototype fixtures beyond the masthead project list. */
const FIXTURE_NAMESPACES = [
  "default",
  "kube-system",
  "kube-public",
  "openshift-console",
  "openshift-monitoring",
  "my-application",
  "tenant-a",
  "prod-frontend",
  "staging",
];

const NAME_PATTERN = /^[a-z0-9]([-a-z0-9]*[a-z0-9])?$/;

type NamespaceSelectProps = {
  id: string;
  value: string;
  onChange: (namespace: string) => void;
};

export default function NamespaceSelect({ id, value, onChange }: NamespaceSelectProps) {
  const { pushToast } = useToast();
  const created = usePrototypeListItems("namespaces");
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState("");
  const [touched, setTouched] = useState(false);

  const options = useMemo(() => {
    const names = new Set<string>();
    for (const project of CONSOLE_PROJECTS) {
      if (project !== "All projects") names.add(project);
    }
    for (const name of FIXTURE_NAMESPACES) names.add(name);
    for (const item of created) {
      if (item.name.trim()) names.add(item.name.trim());
    }
    if (value.trim()) names.add(value.trim());
    return [...names].sort((a, b) => a.localeCompare(b));
  }, [created, value]);

  const trimmed = draft.trim();
  const duplicate = options.includes(trimmed);
  const formatError =
    trimmed.length === 0
      ? "Enter a namespace name."
      : trimmed.length > 63 || !NAME_PATTERN.test(trimmed)
        ? "Use a lowercase DNS label: letters, numbers, and hyphens."
        : duplicate
          ? "A namespace with this name already exists."
          : null;
  const error = touched ? formatError : null;

  const closeCreate = () => {
    setCreating(false);
    setDraft("");
    setTouched(false);
  };

  const createNamespace = () => {
    setTouched(true);
    if (formatError) return;
    addPrototypeListItem("namespaces", { name: trimmed, kind: "Namespace" });
    onChange(trimmed);
    pushToast({
      variant: "success",
      title: `Created namespace ${trimmed}.`,
      href: prototypeDetailPath("namespaces", "", trimmed),
    });
    closeCreate();
  };

  return (
    <FormGroup label="Namespace" isRequired fieldId={id}>
      <Select
        id={id}
        isOpen={open}
        selected={value}
        onSelect={(_event, next) => {
          onChange(String(next));
          setOpen(false);
        }}
        onOpenChange={setOpen}
        toggle={(toggleRef) => (
          <MenuToggle
            ref={toggleRef}
            id={`${id}-toggle`}
            onClick={() => setOpen((current) => !current)}
            isExpanded={open}
            isFullWidth
          >
            {value || "Select a namespace"}
          </MenuToggle>
        )}
      >
        <SelectList>
          {options.map((name) => (
            <SelectOption key={name} value={name}>
              {name}
            </SelectOption>
          ))}
        </SelectList>
      </Select>
      <Button className="pf-v6-u-mt-sm" variant="link" isInline type="button" onClick={() => setCreating(true)}>
        Create namespace
      </Button>
      <Modal variant="small" isOpen={creating} onClose={closeCreate} aria-labelledby={`${id}-create-title`}>
        <ModalHeader title="Create namespace" labelId={`${id}-create-title`} />
        <ModalBody>
          <FormGroup label="Name" isRequired fieldId={`${id}-new-name`}>
            <TextInput
              id={`${id}-new-name`}
              value={draft}
              validated={error ? "error" : "default"}
              onChange={(_event, next) => setDraft(next)}
              onBlur={() => setTouched(true)}
            />
            {error ? <FormHelperText>{error}</FormHelperText> : null}
          </FormGroup>
        </ModalBody>
        <ModalFooter>
          <Button variant="primary" type="button" onClick={createNamespace}>
            Create
          </Button>
          <Button variant="link" type="button" onClick={closeCreate}>
            Cancel
          </Button>
        </ModalFooter>
      </Modal>
    </FormGroup>
  );
}
